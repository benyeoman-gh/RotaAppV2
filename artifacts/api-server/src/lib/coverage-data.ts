import {
  and,
  eq,
  gte,
  inArray,
  isNotNull,
  like,
  lt,
  sql,
} from "drizzle-orm";
import {
  areasTable,
  activityLogTable,
  coverageDemandDefaultTable,
  coverageDemandOverrideTable,
  db,
  openingHoursTable,
  rotaWeeksTable,
  rolesTable,
  setShiftsTable,
  settingsTable,
  shiftSlotsTable,
  staffAreaApprovalsTable,
  staffProfilesTable,
  userRolesTable,
  usualPatternsTable,
  usersTable,
} from "@workspace/db";
import {
  analyzeCoverage,
  calculateCoverage,
  type CoverageHourResult,
  type HourlyDemand,
} from "../engine/coverage";
import {
  assignRotaSlots,
  type RotaAssignmentReason,
  type RotaAssignmentSlot,
  type RotaAssignmentStaff,
} from "../engine/rota-assignment";

const COVERAGE_AREA_IDS = ["area-bar", "area-restaurant"] as const;
const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

type DemandHourView = {
  hour: number;
  startTime: string;
  endTime: string;
  peopleNeeded: number;
};

type SummaryView = {
  neededHours: number;
  rosteredHours: number;
  efficiencyPercent: number;
  slotCount: number;
  startsByTime: Array<{ startTime: string; count: number }>;
};

type SlotView = {
  id: string;
  areaId: string;
  areaName: string;
  date: string;
  startTime: string;
  endTime: string;
  source: "engine" | "manual" | "custom" | "surplus";
  status: "unfilled" | "assigned" | "published";
  reason: string | null;
  assignedUserId: string | null;
  assignedUserName: string | null;
  teamGroup: TeamGroup | null;
  assignmentReason: RotaAssignmentReason | null;
};

type TeamGroup =
  | "supervisors"
  | "restaurant_permanent"
  | "restaurant_casual"
  | "bar"
  | "other";

type RotaStaff = RotaAssignmentStaff & {
  teamGroup: TeamGroup;
  homeAreaId: string | null;
};

type RotaReview = {
  staffHours: Array<{
    userId: string;
    fullName: string;
    teamGroup: TeamGroup;
    contractedHours: number;
    plannedHours: number;
    status: "short" | "on_target" | "over";
  }>;
  supervisorGaps: Array<{
    date: string;
    weekday: number;
    areaId: string;
    areaName: string;
  }>;
  unfilledCount: number;
  surplusCount: number;
};

export class CoverageDataError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
    this.name = "CoverageDataError";
  }
}

function assertDateOnly(value: string): void {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new CoverageDataError("Date must use YYYY-MM-DD format.");
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new CoverageDataError("Date is not a valid calendar date.");
  }
}

function assertMonday(value: string): void {
  assertDateOnly(value);
  if (new Date(`${value}T00:00:00.000Z`).getUTCDay() !== 1) {
    throw new CoverageDataError("Week start date must be a Monday.");
  }
}

function dateForWeekday(weekStartDate: string, weekday: number): string {
  const date = new Date(`${weekStartDate}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + weekday - 1);
  return date.toISOString().slice(0, 10);
}

function weekdayForDate(dateOnly: string): number {
  const day = new Date(`${dateOnly}T00:00:00.000Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

function nextDate(dateOnly: string, days: number): string {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function parseWholeHour(time: string, label: string): number {
  const match = /^([01]\d|2[0-3]):00$/.exec(time);
  if (!match) {
    throw new CoverageDataError(
      `${label} must be on a whole-hour boundary to use hourly coverage demand.`,
    );
  }
  return Number(match[1]);
}

function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

function getOpenHours(opening: {
  opensAt: string;
  closesAt: string;
  closed: boolean;
}): number[] {
  if (opening.closed) return [];
  const firstHour = parseWholeHour(opening.opensAt, "Opening time");
  const closingHour = parseWholeHour(opening.closesAt, "Closing time");
  if (closingHour <= firstHour) {
    throw new CoverageDataError("Closing time must be after opening time.");
  }
  return Array.from(
    { length: closingHour - firstHour },
    (_, index) => firstHour + index,
  );
}

function parseClockMinutes(time: string, label: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) {
    throw new CoverageDataError(`${label} must use a valid HH:mm time.`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

function addHours(time: string, hours: number): string {
  return formatHour(parseWholeHour(time, "Shift start") + hours);
}

function durationHours(startTime: string, endTime: string): number {
  return (
    (parseClockMinutes(endTime, "Shift end") -
      parseClockMinutes(startTime, "Shift start")) /
    60
  );
}

function hourlyCoverShifts(
  shifts: Array<{ startTime: string; endTime: string }>,
): Array<{ startTime: string; endTime: string }> {
  return shifts.flatMap((shift) => {
    const start = parseClockMinutes(shift.startTime, "Custom shift start");
    const end = parseClockMinutes(shift.endTime, "Custom shift end");
    const buckets = [];
    for (let hour = Math.floor(start / 60); hour * 60 < end; hour += 1) {
      buckets.push({
        startTime: formatHour(hour),
        endTime: formatHour(hour + 1),
      });
    }
    return buckets;
  });
}

function createSummary(
  neededHours: number,
  rosteredHours: number,
  slots: Array<{ startTime: string }>,
): SummaryView {
  const starts = new Map<string, number>();
  for (const slot of slots) {
    starts.set(slot.startTime, (starts.get(slot.startTime) ?? 0) + 1);
  }
  const startsByTime = [...starts.entries()]
    .map(([startTime, count]) => ({ startTime, count }))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  return {
    neededHours,
    rosteredHours,
    efficiencyPercent:
      rosteredHours === 0
        ? 0
        : Math.round((neededHours / rosteredHours) * 1000) / 10,
    slotCount: slots.length,
    startsByTime,
  };
}

function combineSummaries(summaries: SummaryView[]): SummaryView {
  return createSummary(
    summaries.reduce((sum, summary) => sum + summary.neededHours, 0),
    summaries.reduce((sum, summary) => sum + summary.rosteredHours, 0),
    summaries.flatMap((summary) =>
      summary.startsByTime.flatMap(({ startTime, count }) =>
        Array.from({ length: count }, () => ({ startTime })),
      ),
    ),
  );
}

async function getArea(areaId: string) {
  if (!COVERAGE_AREA_IDS.includes(areaId as (typeof COVERAGE_AREA_IDS)[number])) {
    throw new CoverageDataError(
      "Coverage demand is available for Bar and Restaurant only.",
    );
  }
  const [area] = await db
    .select({
      id: areasTable.id,
      name: areasTable.name,
    })
    .from(areasTable)
    .where(and(eq(areasTable.id, areaId), eq(areasTable.retired, false)))
    .limit(1);
  if (!area) throw new CoverageDataError("Coverage area not found.", 404);
  return area;
}

async function listAreas() {
  return db
    .select({
      id: areasTable.id,
      name: areasTable.name,
    })
    .from(areasTable)
    .where(
      and(
        inArray(areasTable.id, [...COVERAGE_AREA_IDS]),
        eq(areasTable.retired, false),
      ),
    )
    .orderBy(areasTable.name);
}

async function getOpening(areaId: string, weekday: number) {
  const [opening] = await db
    .select({
      opensAt: openingHoursTable.opensAt,
      closesAt: openingHoursTable.closesAt,
      closed: openingHoursTable.closed,
    })
    .from(openingHoursTable)
    .where(
      and(
        eq(openingHoursTable.areaId, areaId),
        eq(openingHoursTable.weekday, weekday),
      ),
    )
    .limit(1);
  if (!opening) {
    throw new CoverageDataError("Opening hours are missing for this day.", 404);
  }
  return opening;
}

async function getShiftLengthHours(): Promise<number> {
  const [setting] = await db
    .select({ value: settingsTable.value })
    .from(settingsTable)
    .where(eq(settingsTable.key, "shiftLengthHours"))
    .limit(1);
  const shiftLengthHours = Number(setting?.value ?? 8);
  if (!Number.isInteger(shiftLengthHours) || shiftLengthHours < 1) {
    throw new CoverageDataError("Configured shift length is invalid.", 500);
  }
  return shiftLengthHours;
}

async function getDemandRows(
  areaId: string,
  weekday: number,
  date: string | null,
) {
  const [defaults, overrides] = await Promise.all([
    db
      .select({
        hour: coverageDemandDefaultTable.hour,
        peopleNeeded: coverageDemandDefaultTable.peopleNeeded,
      })
      .from(coverageDemandDefaultTable)
      .where(
        and(
          eq(coverageDemandDefaultTable.areaId, areaId),
          eq(coverageDemandDefaultTable.weekday, weekday),
        ),
      ),
    date
      ? db
          .select({
            hour: coverageDemandOverrideTable.hour,
            peopleNeeded: coverageDemandOverrideTable.peopleNeeded,
          })
          .from(coverageDemandOverrideTable)
          .where(
            and(
              eq(coverageDemandOverrideTable.areaId, areaId),
              eq(coverageDemandOverrideTable.date, date),
            ),
          )
      : Promise.resolve([]),
  ]);
  return {
    defaults: new Map(defaults.map((row) => [row.hour, row.peopleNeeded])),
    overrides: new Map(overrides.map((row) => [row.hour, row.peopleNeeded])),
  };
}

async function buildDemandDay(
  areaId: string,
  weekday: number,
  weekStartDate: string | null,
) {
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) {
    throw new CoverageDataError("Weekday must be between 1 and 7.");
  }
  if (weekStartDate) assertMonday(weekStartDate);
  const area = await getArea(areaId);
  const opening = await getOpening(areaId, weekday);
  const dayDate = weekStartDate
    ? dateForWeekday(weekStartDate, weekday)
    : null;
  const demandRows = await getDemandRows(areaId, weekday, dayDate);
  const hours: DemandHourView[] = getOpenHours(opening).map((hour) => ({
    hour,
    startTime: formatHour(hour),
    endTime: formatHour(hour + 1),
    peopleNeeded:
      demandRows.overrides.get(hour) ?? demandRows.defaults.get(hour) ?? 0,
  }));
  return {
    areaId: area.id,
    areaName: area.name,
    weekday,
    dayName: DAY_NAMES[weekday - 1],
    opensAt: opening.opensAt,
    closesAt: opening.closesAt,
    closed: opening.closed,
    weekStartDate,
    source: demandRows.overrides.size > 0 ? "override" as const : "default" as const,
    hours,
  };
}

async function saveDemand(
  areaId: string,
  weekday: number,
  weekStartDate: string | undefined,
  hours: Array<{ hour: number; peopleNeeded: number }>,
) {
  if (weekStartDate) assertMonday(weekStartDate);
  const area = await getArea(areaId);
  const opening = await getOpening(areaId, weekday);
  if (opening.closed) {
    throw new CoverageDataError("Demand cannot be edited on a closed day.");
  }
  const expectedHours = getOpenHours(opening);
  const hoursByValue = new Map<number, number>();
  for (const row of hours) {
    if (
      !Number.isInteger(row.hour) ||
      !Number.isInteger(row.peopleNeeded) ||
      row.peopleNeeded < 0 ||
      hoursByValue.has(row.hour)
    ) {
      throw new CoverageDataError(
        "Each open hour must have one non-negative whole-number demand value.",
      );
    }
    hoursByValue.set(row.hour, row.peopleNeeded);
  }
  if (
    expectedHours.length !== hoursByValue.size ||
    expectedHours.some((hour) => !hoursByValue.has(hour))
  ) {
    throw new CoverageDataError(
      "Demand must include exactly one value for every open hour.",
    );
  }

  if (weekStartDate) {
    const date = dateForWeekday(weekStartDate, weekday);
    await db
      .insert(coverageDemandOverrideTable)
      .values(
        expectedHours.map((hour) => ({
          areaId: area.id,
          date,
          hour,
          peopleNeeded: hoursByValue.get(hour) ?? 0,
        })),
      )
      .onConflictDoUpdate({
        target: [
          coverageDemandOverrideTable.areaId,
          coverageDemandOverrideTable.date,
          coverageDemandOverrideTable.hour,
        ],
        set: { peopleNeeded: sql`excluded.people_needed` },
      });
  } else {
    await db
      .insert(coverageDemandDefaultTable)
      .values(
        expectedHours.map((hour) => ({
          areaId: area.id,
          weekday,
          hour,
          peopleNeeded: hoursByValue.get(hour) ?? 0,
        })),
      )
      .onConflictDoUpdate({
        target: [
          coverageDemandDefaultTable.areaId,
          coverageDemandDefaultTable.weekday,
          coverageDemandDefaultTable.hour,
        ],
        set: { peopleNeeded: sql`excluded.people_needed` },
      });
  }
  return buildDemandDay(areaId, weekday, weekStartDate ?? null);
}

async function copyDemand(
  areaId: string,
  sourceWeekday: number,
  targetWeekdays: number[],
  weekStartDate: string | undefined,
) {
  if (weekStartDate) assertMonday(weekStartDate);
  if (
    !Number.isInteger(sourceWeekday) ||
    sourceWeekday < 1 ||
    sourceWeekday > 7 ||
    targetWeekdays.length === 0 ||
    new Set(targetWeekdays).size !== targetWeekdays.length ||
    targetWeekdays.some(
      (weekday) =>
        !Number.isInteger(weekday) || weekday < 1 || weekday > 7,
    )
  ) {
    throw new CoverageDataError("Select valid target weekdays to copy.");
  }
  if (targetWeekdays.includes(sourceWeekday)) {
    throw new CoverageDataError("The source weekday cannot also be a target.");
  }

  const source = await buildDemandDay(areaId, sourceWeekday, weekStartDate ?? null);
  if (source.closed) {
    throw new CoverageDataError("A closed day cannot be used as a source.");
  }
  const sourceByHour = new Map(
    source.hours.map((row) => [row.hour, row.peopleNeeded]),
  );
  const area = await getArea(areaId);
  const targetOpenings = await Promise.all(
    targetWeekdays.map((weekday) => getOpening(areaId, weekday)),
  );
  await db.transaction(async (tx) => {
    for (const [index, weekday] of targetWeekdays.entries()) {
      const opening = targetOpenings[index];
      if (opening.closed) {
        throw new CoverageDataError(
          `${DAY_NAMES[weekday - 1]} is closed and cannot receive demand.`,
        );
      }
      const targetHours = getOpenHours(opening);
      const values = targetHours.map((hour) => ({
        areaId: area.id,
        hour,
        peopleNeeded: sourceByHour.get(hour) ?? 0,
      }));
      if (weekStartDate) {
        const date = dateForWeekday(weekStartDate, weekday);
        await tx
          .insert(coverageDemandOverrideTable)
          .values(values.map((row) => ({ ...row, date })))
          .onConflictDoUpdate({
            target: [
              coverageDemandOverrideTable.areaId,
              coverageDemandOverrideTable.date,
              coverageDemandOverrideTable.hour,
            ],
            set: { peopleNeeded: sql`excluded.people_needed` },
          });
      } else {
        await tx
          .insert(coverageDemandDefaultTable)
          .values(values.map((row) => ({ ...row, weekday })))
          .onConflictDoUpdate({
            target: [
              coverageDemandDefaultTable.areaId,
              coverageDemandDefaultTable.weekday,
              coverageDemandDefaultTable.hour,
            ],
            set: { peopleNeeded: sql`excluded.people_needed` },
          });
      }
    }
  });
  return { success: true, copiedDays: targetWeekdays.length };
}

function daySlotsFor(
  slots: typeof shiftSlotsTable.$inferSelect[],
  areaId: string,
  date: string,
  areaName: string,
  staffById: Map<string, RotaStaff>,
): SlotView[] {
  return slots
    .filter((slot) => slot.areaId === areaId && slot.date === date)
    .map((slot) => ({
      id: slot.id,
      areaId: slot.areaId,
      areaName,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      source: slot.source as SlotView["source"],
      status: slot.status as SlotView["status"],
      reason: slot.reason,
      assignedUserId: slot.assignedUserId,
      assignedUserName: slot.assignedUserId
        ? staffById.get(slot.assignedUserId)?.fullName ?? null
        : null,
      teamGroup: slot.assignedUserId
        ? staffById.get(slot.assignedUserId)?.teamGroup ?? null
        : null,
      assignmentReason: slot.assignmentReason as RotaAssignmentReason | null,
    }))
    .sort((a, b) =>
      a.startTime === b.startTime
        ? a.id.localeCompare(b.id)
        : a.startTime.localeCompare(b.startTime),
    );
}

function hourlyDemand(
  opening: { closed: boolean; opensAt: string; closesAt: string },
  defaults: Map<number, number>,
  overrides: Map<number, number>,
): HourlyDemand[] {
  return getOpenHours(opening).map((hour) => ({
    hour,
    peopleNeeded: overrides.get(hour) ?? defaults.get(hour) ?? 0,
  }));
}

function hoursForDay(
  analysis: { hours: CoverageHourResult[] },
): CoverageHourResult[] {
  return analysis.hours;
}

async function loadRotaStaff(): Promise<RotaStaff[]> {
  const [profiles, roles, approvals, patterns, setShifts] = await Promise.all([
    db
      .select({
        userId: usersTable.id,
        fullName: staffProfilesTable.fullName,
        contractType: staffProfilesTable.contractType,
        contractedHoursPerWeek: staffProfilesTable.contractedHoursPerWeek,
        shiftType: staffProfilesTable.shiftType,
        homeAreaId: staffProfilesTable.homeAreaId,
      })
      .from(usersTable)
      .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
      .where(eq(usersTable.active, true)),
    db
      .select({
        userId: userRolesTable.userId,
        roleName: rolesTable.name,
      })
      .from(userRolesTable)
      .innerJoin(usersTable, eq(usersTable.id, userRolesTable.userId))
      .innerJoin(rolesTable, eq(rolesTable.id, userRolesTable.roleId))
      .where(eq(usersTable.active, true)),
    db
      .select({
        userId: staffAreaApprovalsTable.userId,
        areaId: staffAreaApprovalsTable.areaId,
      })
      .from(staffAreaApprovalsTable)
      .innerJoin(usersTable, eq(usersTable.id, staffAreaApprovalsTable.userId))
      .where(eq(usersTable.active, true)),
    db
      .select({
        userId: usualPatternsTable.userId,
        weekday: usualPatternsTable.weekday,
        startTime: usualPatternsTable.startTime,
        areaId: usualPatternsTable.areaId,
      })
      .from(usualPatternsTable)
      .innerJoin(usersTable, eq(usersTable.id, usualPatternsTable.userId))
      .where(eq(usersTable.active, true)),
    db
      .select({
        userId: setShiftsTable.userId,
        id: setShiftsTable.id,
        weekday: setShiftsTable.weekday,
        startTime: setShiftsTable.startTime,
        endTime: setShiftsTable.endTime,
        areaId: setShiftsTable.areaId,
      })
      .from(setShiftsTable)
      .innerJoin(usersTable, eq(usersTable.id, setShiftsTable.userId))
      .where(eq(usersTable.active, true)),
  ]);
  const rolesByUser = new Map<string, string[]>();
  for (const row of roles) {
    rolesByUser.set(row.userId, [
      ...(rolesByUser.get(row.userId) ?? []),
      row.roleName,
    ]);
  }
  const approvalsByUser = new Map<string, string[]>();
  for (const row of approvals) {
    approvalsByUser.set(row.userId, [
      ...(approvalsByUser.get(row.userId) ?? []),
      row.areaId,
    ]);
  }
  const patternsByUser = new Map<
    string,
    RotaAssignmentStaff["usualPatterns"]
  >();
  for (const row of patterns) {
    patternsByUser.set(row.userId, [
      ...(patternsByUser.get(row.userId) ?? []),
      { weekday: row.weekday, startTime: row.startTime, areaId: row.areaId },
    ]);
  }
  const setShiftsByUser = new Map<
    string,
    RotaAssignmentStaff["setShifts"]
  >();
  for (const row of setShifts) {
    setShiftsByUser.set(row.userId, [
      ...(setShiftsByUser.get(row.userId) ?? []),
      {
        id: row.id,
        weekday: row.weekday,
        startTime: row.startTime,
        endTime: row.endTime,
        areaId: row.areaId,
      },
    ]);
  }

  return profiles.map((profile) => {
    const staffRoles = rolesByUser.get(profile.userId) ?? [];
    const teamGroup: TeamGroup = staffRoles.includes("Supervisor")
      ? "supervisors"
      : profile.homeAreaId === "area-restaurant"
        ? profile.contractType === "casual"
          ? "restaurant_casual"
          : "restaurant_permanent"
        : profile.homeAreaId === "area-bar"
          ? "bar"
          : "other";
    return {
      userId: profile.userId,
      fullName: profile.fullName,
      roles: staffRoles,
      contractType: profile.contractType as RotaAssignmentStaff["contractType"],
      contractedHoursPerWeek: profile.contractedHoursPerWeek,
      shiftType: profile.shiftType as RotaAssignmentStaff["shiftType"],
      approvedAreaIds: approvalsByUser.get(profile.userId) ?? [],
      usualPatterns: patternsByUser.get(profile.userId) ?? [],
      setShifts: setShiftsByUser.get(profile.userId) ?? [],
      teamGroup,
      homeAreaId: profile.homeAreaId,
    };
  });
}

function createRotaReview(
  staff: RotaStaff[],
  areas: Array<{
    areaId: string;
    areaName: string;
    days: Array<{ date: string; weekday: number; closed: boolean }>;
  }>,
  slots: SlotView[],
): RotaReview {
  const activeStaff = staff.filter(
    (person) =>
      person.contractType === "contracted" &&
      !person.roles.includes("Manager"),
  );
  const hoursByUser = new Map<string, number>();
  for (const slot of slots) {
    if (slot.assignedUserId) {
      hoursByUser.set(
        slot.assignedUserId,
        (hoursByUser.get(slot.assignedUserId) ?? 0) +
          durationHours(slot.startTime, slot.endTime),
      );
    }
  }
  const staffHours = activeStaff.map((person) => {
    const contractedHours = person.contractedHoursPerWeek ?? 0;
    const plannedHours = hoursByUser.get(person.userId) ?? 0;
    return {
      userId: person.userId,
      fullName: person.fullName,
      teamGroup: person.teamGroup,
      contractedHours,
      plannedHours,
      status:
        plannedHours < contractedHours - 0.01
          ? "short" as const
          : plannedHours > contractedHours + 0.01
            ? "over" as const
            : "on_target" as const,
    };
  });
  const supervisorGaps = areas.flatMap((area) =>
    area.days.flatMap((day) => {
      if (day.closed) return [];
      const hasSupervisor = slots.some((slot) => {
        if (
          slot.areaId !== area.areaId ||
          slot.date !== day.date ||
          !slot.assignedUserId
        ) {
          return false;
        }
        return (
          staff.find((person) => person.userId === slot.assignedUserId)?.roles
            .includes("Supervisor") ?? false
        );
      });
      return hasSupervisor
        ? []
        : [{
            date: day.date,
            weekday: day.weekday,
            areaId: area.areaId,
            areaName: area.areaName,
          }];
    }),
  );
  return {
    staffHours,
    supervisorGaps,
    unfilledCount: slots.filter((slot) => !slot.assignedUserId).length,
    surplusCount: slots.filter((slot) => slot.source === "surplus").length,
  };
}

async function getCoverageWeek(weekStartDate: string) {
  assertMonday(weekStartDate);
  const endDate = nextDate(weekStartDate, 7);
  const [weekRows, areas, openingRows, defaultRows, overrideRows] =
    await Promise.all([
      db
        .select()
        .from(rotaWeeksTable)
        .where(eq(rotaWeeksTable.weekStartDate, weekStartDate))
        .limit(1),
      listAreas(),
      db
        .select({
          areaId: openingHoursTable.areaId,
          weekday: openingHoursTable.weekday,
          opensAt: openingHoursTable.opensAt,
          closesAt: openingHoursTable.closesAt,
          closed: openingHoursTable.closed,
        })
        .from(openingHoursTable)
        .where(inArray(openingHoursTable.areaId, [...COVERAGE_AREA_IDS])),
      db
        .select({
          areaId: coverageDemandDefaultTable.areaId,
          weekday: coverageDemandDefaultTable.weekday,
          hour: coverageDemandDefaultTable.hour,
          peopleNeeded: coverageDemandDefaultTable.peopleNeeded,
        })
        .from(coverageDemandDefaultTable)
        .where(inArray(coverageDemandDefaultTable.areaId, [...COVERAGE_AREA_IDS])),
      db
        .select({
          areaId: coverageDemandOverrideTable.areaId,
          date: coverageDemandOverrideTable.date,
          hour: coverageDemandOverrideTable.hour,
          peopleNeeded: coverageDemandOverrideTable.peopleNeeded,
        })
        .from(coverageDemandOverrideTable)
        .where(
          and(
            inArray(coverageDemandOverrideTable.areaId, [...COVERAGE_AREA_IDS]),
            gte(coverageDemandOverrideTable.date, weekStartDate),
            lt(coverageDemandOverrideTable.date, endDate),
          ),
        ),
    ]);
  const week = weekRows[0] ?? null;
  const slots = week
    ? await db
        .select()
        .from(shiftSlotsTable)
        .where(eq(shiftSlotsTable.rotaWeekId, week.id))
    : [];
  const staff =
    week?.assignmentBuiltAt || slots.some((slot) => slot.assignedUserId)
      ? await loadRotaStaff()
      : [];
  const staffById = new Map(staff.map((person) => [person.userId, person]));
  const openings = new Map(
    openingRows.map((row) => [`${row.areaId}:${row.weekday}`, row]),
  );
  const defaultsByDay = new Map<string, Map<number, number>>();
  for (const row of defaultRows) {
    const key = `${row.areaId}:${row.weekday}`;
    if (!defaultsByDay.has(key)) defaultsByDay.set(key, new Map());
    defaultsByDay.get(key)?.set(row.hour, row.peopleNeeded);
  }
  const overridesByDay = new Map<string, Map<number, number>>();
  for (const row of overrideRows) {
    const key = `${row.areaId}:${row.date}`;
    if (!overridesByDay.has(key)) overridesByDay.set(key, new Map());
    overridesByDay.get(key)?.set(row.hour, row.peopleNeeded);
  }
  const shiftLengthHours = await getShiftLengthHours();
  const areaResults = [];

  for (const area of areas) {
    const days = [];
    for (let weekday = 1; weekday <= 7; weekday += 1) {
      const date = dateForWeekday(weekStartDate, weekday);
      const opening = openings.get(`${area.id}:${weekday}`);
      if (!opening) {
        throw new CoverageDataError(
          `Opening hours are missing for ${area.name} on ${DAY_NAMES[weekday - 1]}.`,
          500,
        );
      }
      const daySlots = daySlotsFor(
        slots,
        area.id,
        date,
        area.name,
        staffById,
      );
      const demand = hourlyDemand(
        opening,
        defaultsByDay.get(`${area.id}:${weekday}`) ?? new Map(),
        overridesByDay.get(`${area.id}:${date}`) ?? new Map(),
      );
      let dayHours: CoverageHourResult[] = [];
      let neededHours = 0;
      let rosteredHours = 0;
      if (!opening.closed) {
        const analysis = analyzeCoverage({
          opensAt: opening.opensAt,
          closesAt: opening.closesAt,
          shiftLengthHours,
          demand,
          coverShifts: hourlyCoverShifts(daySlots),
        });
        dayHours = hoursForDay(analysis);
        neededHours = analysis.neededHours;
        rosteredHours = daySlots.reduce(
          (sum, slot) => sum + durationHours(slot.startTime, slot.endTime),
          0,
        );
      } else {
        rosteredHours = daySlots.reduce(
          (sum, slot) => sum + durationHours(slot.startTime, slot.endTime),
          0,
        );
      }
      days.push({
        date,
        weekday,
        dayName: DAY_NAMES[weekday - 1],
        opensAt: opening.opensAt,
        closesAt: opening.closesAt,
        closed: opening.closed,
        summary: createSummary(neededHours, rosteredHours, daySlots),
        hours: dayHours,
        slots: daySlots,
      });
    }
    areaResults.push({
      areaId: area.id,
      areaName: area.name,
      summary: combineSummaries(days.map((day) => day.summary)),
      days,
    });
  }

  return {
    weekId: week?.id ?? null,
    weekStartDate,
    status: (week?.status as "draft" | "published" | undefined) ?? null,
    generated: Boolean(week),
    areas: areaResults,
    summary: combineSummaries(areaResults.map((area) => area.summary)),
    rotaReview:
      week?.assignmentBuiltAt
        ? createRotaReview(
            staff,
            areaResults.map((area) => ({
              areaId: area.areaId,
              areaName: area.areaName,
              days: area.days,
            })),
            areaResults.flatMap((area) =>
              area.days.flatMap((day) => day.slots),
            ),
          )
        : null,
  };
}

async function buildRota(weekStartDate: string, actorId: string) {
  assertMonday(weekStartDate);
  const [week] = await db
    .select()
    .from(rotaWeeksTable)
    .where(eq(rotaWeeksTable.weekStartDate, weekStartDate))
    .limit(1);
  if (!week) {
    throw new CoverageDataError(
      "Calculate coverage before building the rota.",
      404,
    );
  }
  if (week.status === "published") {
    throw new CoverageDataError("Published weeks cannot be changed.", 409);
  }
  const coverage = await getCoverageWeek(weekStartDate);
  if (!coverage.generated) {
    throw new CoverageDataError(
      "Calculate coverage before building the rota.",
      404,
    );
  }

  const [staff, shiftLengthHours, adjacentRows] = await Promise.all([
    loadRotaStaff(),
    getShiftLengthHours(),
    db
      .select({
        userId: shiftSlotsTable.assignedUserId,
        date: shiftSlotsTable.date,
        startTime: shiftSlotsTable.startTime,
        endTime: shiftSlotsTable.endTime,
      })
      .from(shiftSlotsTable)
      .where(
        and(
          isNotNull(shiftSlotsTable.assignedUserId),
          gte(shiftSlotsTable.date, nextDate(weekStartDate, -7)),
          lt(shiftSlotsTable.date, nextDate(weekStartDate, 14)),
        ),
      ),
  ]);
  const weekEndDate = nextDate(weekStartDate, 7);
  const neighboringCommitments = adjacentRows
    .filter((row) => row.userId && (row.date < weekStartDate || row.date >= weekEndDate))
    .map((row) => ({
      userId: row.userId as string,
      date: row.date,
      startTime: row.startTime,
      endTime: row.endTime,
    }));
  const assignmentInputSlots = coverage.areas.flatMap((area) =>
    area.days.flatMap((day) =>
      day.slots.map((slot) => ({
        ...slot,
        weekday: day.weekday,
        source: slot.source as RotaAssignmentSlot["source"],
      })),
    ),
  );
  const assignmentResult = assignRotaSlots({
    slots: assignmentInputSlots,
    staff,
    demand: coverage.areas.flatMap((area) =>
      area.days.flatMap((day) =>
        day.hours.map((hour) => ({
          areaId: area.areaId,
          date: day.date,
          hour: hour.hour,
          peopleNeeded: hour.demand,
        })),
      ),
    ),
    openings: coverage.areas.flatMap((area) =>
      area.days.map((day) => ({
        areaId: area.areaId,
        areaName: area.areaName,
        date: day.date,
        weekday: day.weekday,
        opensAt: day.opensAt,
        closesAt: day.closesAt,
        closed: day.closed,
      })),
    ),
    neighboringCommitments,
    standardShiftHours: shiftLengthHours,
  });
  const beforeSlots = assignmentInputSlots;
  const beforeAssignedCount = beforeSlots.filter(
    (slot) => slot.assignedUserId !== null,
  ).length;
  const beforeSurplusCount = beforeSlots.filter(
    (slot) => slot.source === "surplus",
  ).length;
  const assignmentsByReason = assignmentResult.slots.reduce<
    Record<string, number>
  >((counts, slot) => {
    if (slot.assignmentReason) {
      counts[slot.assignmentReason] =
        (counts[slot.assignmentReason] ?? 0) + 1;
    }
    return counts;
  }, {});

  await db.transaction(async (tx) => {
    const [lockedWeek] = await tx
      .select()
      .from(rotaWeeksTable)
      .where(eq(rotaWeeksTable.id, week.id))
      .for("update")
      .limit(1);
    if (!lockedWeek) {
      throw new CoverageDataError("Draft week not found.", 404);
    }
    if (lockedWeek.status === "published") {
      throw new CoverageDataError("Published weeks cannot be changed.", 409);
    }

    await tx
      .delete(shiftSlotsTable)
      .where(
        and(
          eq(shiftSlotsTable.rotaWeekId, lockedWeek.id),
          eq(shiftSlotsTable.source, "surplus"),
        ),
      );
    for (const slot of assignmentResult.slots) {
      if (slot.source === "manual") continue;
      if (slot.source === "surplus") {
        await tx.insert(shiftSlotsTable).values({
          rotaWeekId: lockedWeek.id,
          areaId: slot.areaId,
          date: slot.date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          source: "surplus",
          assignedUserId: slot.assignedUserId,
          status: slot.assignedUserId ? "assigned" : "unfilled",
          reason: null,
          assignmentReason: slot.assignmentReason,
        });
        continue;
      }
      if (
        slot.source !== "engine" &&
        !(slot.source === "custom" && slot.reason?.startsWith("set_shift:"))
      ) {
        continue;
      }
      await tx
        .update(shiftSlotsTable)
        .set({
          assignedUserId: slot.assignedUserId,
          status: slot.assignedUserId ? "assigned" : "unfilled",
          assignmentReason: slot.assignmentReason,
        })
        .where(
          and(
            eq(shiftSlotsTable.id, slot.id),
            eq(shiftSlotsTable.rotaWeekId, lockedWeek.id),
          ),
        );
    }

    await tx.insert(activityLogTable).values({
      actorId,
      action: "rota.build",
      recordType: "rota_week",
      recordId: lockedWeek.id,
      beforeDetails: {
        assignedCount: beforeAssignedCount,
        surplusCount: beforeSurplusCount,
      },
      afterDetails: {
        assignedCount: assignmentResult.slots.filter(
          (slot) => slot.assignedUserId !== null,
        ).length,
        unfilledCount: assignmentResult.unfilledCount,
        surplusCount: assignmentResult.surplusCount,
        assignmentsByReason,
      },
    });
    await tx
      .update(rotaWeeksTable)
      .set({ assignmentBuiltAt: new Date() })
      .where(eq(rotaWeeksTable.id, lockedWeek.id));
  });

  return getCoverageWeek(weekStartDate);
}

async function generateCoverageWeek(weekStartDate: string) {
  assertMonday(weekStartDate);
  const areas = await listAreas();
  const shiftLengthHours = await getShiftLengthHours();
  const endDate = nextDate(weekStartDate, 7);
  const [openingRows, defaultRows, overrideRows] = await Promise.all([
    db
      .select({
        areaId: openingHoursTable.areaId,
        weekday: openingHoursTable.weekday,
        opensAt: openingHoursTable.opensAt,
        closesAt: openingHoursTable.closesAt,
        closed: openingHoursTable.closed,
      })
      .from(openingHoursTable)
      .where(inArray(openingHoursTable.areaId, [...COVERAGE_AREA_IDS])),
    db
      .select({
        areaId: coverageDemandDefaultTable.areaId,
        weekday: coverageDemandDefaultTable.weekday,
        hour: coverageDemandDefaultTable.hour,
        peopleNeeded: coverageDemandDefaultTable.peopleNeeded,
      })
      .from(coverageDemandDefaultTable)
      .where(inArray(coverageDemandDefaultTable.areaId, [...COVERAGE_AREA_IDS])),
    db
      .select({
        areaId: coverageDemandOverrideTable.areaId,
        date: coverageDemandOverrideTable.date,
        hour: coverageDemandOverrideTable.hour,
        peopleNeeded: coverageDemandOverrideTable.peopleNeeded,
      })
      .from(coverageDemandOverrideTable)
      .where(
        and(
          inArray(coverageDemandOverrideTable.areaId, [...COVERAGE_AREA_IDS]),
          gte(coverageDemandOverrideTable.date, weekStartDate),
          lt(coverageDemandOverrideTable.date, endDate),
        ),
      ),
  ]);
  const [setShiftRows, managerRows] = await Promise.all([
    db
      .select({
        id: setShiftsTable.id,
        userId: setShiftsTable.userId,
        weekday: setShiftsTable.weekday,
        startTime: setShiftsTable.startTime,
        endTime: setShiftsTable.endTime,
        areaId: setShiftsTable.areaId,
      })
      .from(setShiftsTable)
      .innerJoin(usersTable, eq(usersTable.id, setShiftsTable.userId))
      .innerJoin(
        staffProfilesTable,
        eq(staffProfilesTable.userId, setShiftsTable.userId),
      )
      .where(
        and(
          eq(usersTable.active, true),
          inArray(staffProfilesTable.shiftType, ["fixed", "short"]),
          inArray(setShiftsTable.areaId, [...COVERAGE_AREA_IDS]),
        ),
      ),
    db
      .selectDistinct({ userId: userRolesTable.userId })
      .from(userRolesTable)
      .where(eq(userRolesTable.roleId, "manager")),
  ]);
  const managerIds = new Set(managerRows.map((row) => row.userId));
  const activeSetShifts = setShiftRows.filter(
    (row) => !managerIds.has(row.userId),
  );
  const setShiftsByAreaDay = new Map<
    string,
    typeof activeSetShifts
  >();
  for (const shift of activeSetShifts) {
    const key = `${shift.areaId}:${shift.weekday}`;
    setShiftsByAreaDay.set(key, [
      ...(setShiftsByAreaDay.get(key) ?? []),
      shift,
    ]);
  }
  const openings = new Map(
    openingRows.map((row) => [`${row.areaId}:${row.weekday}`, row]),
  );
  const defaultsByDay = new Map<string, Map<number, number>>();
  for (const row of defaultRows) {
    const key = `${row.areaId}:${row.weekday}`;
    if (!defaultsByDay.has(key)) defaultsByDay.set(key, new Map());
    defaultsByDay.get(key)?.set(row.hour, row.peopleNeeded);
  }
  const overridesByDay = new Map<string, Map<number, number>>();
  for (const row of overrideRows) {
    const key = `${row.areaId}:${row.date}`;
    if (!overridesByDay.has(key)) overridesByDay.set(key, new Map());
    overridesByDay.get(key)?.set(row.hour, row.peopleNeeded);
  }
  const engineSlots: Array<{
    areaId: string;
    date: string;
    startTime: string;
    endTime: string;
    source: "engine";
    status: "unfilled";
  }> = [];
  const setShiftSlots: Array<{
    areaId: string;
    date: string;
    startTime: string;
    endTime: string;
    source: "custom";
    status: "unfilled";
    reason: string;
  }> = [];

  for (const area of areas) {
    for (let weekday = 1; weekday <= 7; weekday += 1) {
      const opening = openings.get(`${area.id}:${weekday}`);
      if (!opening) {
        throw new CoverageDataError(
          `Opening hours are missing for ${area.name} on ${DAY_NAMES[weekday - 1]}.`,
          500,
        );
      }
      if (opening.closed) continue;
      const date = dateForWeekday(weekStartDate, weekday);
      const demand = hourlyDemand(
        opening,
        defaultsByDay.get(`${area.id}:${weekday}`) ?? new Map(),
        overridesByDay.get(`${area.id}:${date}`) ?? new Map(),
      );
      const fixedShifts =
        setShiftsByAreaDay.get(`${area.id}:${weekday}`) ?? [];
      for (const shift of fixedShifts) {
        setShiftSlots.push({
          areaId: shift.areaId,
          date,
          startTime: shift.startTime,
          endTime: shift.endTime,
          source: "custom",
          status: "unfilled",
          reason: `set_shift:${shift.id}`,
        });
      }
      const plan = calculateCoverage({
        opensAt: opening.opensAt,
        closesAt: opening.closesAt,
        shiftLengthHours,
        demand,
        fixedCover: hourlyCoverShifts(fixedShifts),
      });
      engineSlots.push(
        ...plan.slots.map((slot) => ({
          areaId: area.id,
          date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          source: "engine" as const,
          status: "unfilled" as const,
        })),
      );
    }
  }

  await db.transaction(async (tx) => {
    let [week] = await tx
      .select()
      .from(rotaWeeksTable)
      .where(eq(rotaWeeksTable.weekStartDate, weekStartDate))
      .limit(1);
    if (!week) {
      [week] = await tx
        .insert(rotaWeeksTable)
        .values({ weekStartDate, status: "draft" })
        .onConflictDoNothing()
        .returning();
    }
    if (!week) {
      [week] = await tx
        .select()
        .from(rotaWeeksTable)
        .where(eq(rotaWeeksTable.weekStartDate, weekStartDate))
        .limit(1);
    }
    if (!week) {
      throw new CoverageDataError("Could not create the draft week.", 500);
    }
    if (week.status === "published") {
      throw new CoverageDataError(
        "Published weeks cannot be regenerated.",
        409,
      );
    }
    await tx
      .update(rotaWeeksTable)
      .set({ assignmentBuiltAt: null })
      .where(eq(rotaWeeksTable.id, week.id));
    await tx
      .delete(shiftSlotsTable)
      .where(
        and(
          eq(shiftSlotsTable.rotaWeekId, week.id),
          eq(shiftSlotsTable.source, "engine"),
        ),
      );
    await tx
      .delete(shiftSlotsTable)
      .where(
        and(
          eq(shiftSlotsTable.rotaWeekId, week.id),
          eq(shiftSlotsTable.source, "surplus"),
        ),
      );
    await tx
      .delete(shiftSlotsTable)
      .where(
        and(
          eq(shiftSlotsTable.rotaWeekId, week.id),
          eq(shiftSlotsTable.source, "custom"),
          like(shiftSlotsTable.reason, "set_shift:%"),
        ),
      );
    if (engineSlots.length > 0) {
      await tx
        .insert(shiftSlotsTable)
        .values(engineSlots.map((slot) => ({ ...slot, rotaWeekId: week.id })));
    }
    if (setShiftSlots.length > 0) {
      await tx
        .insert(shiftSlotsTable)
        .values(setShiftSlots.map((slot) => ({ ...slot, rotaWeekId: week.id })));
    }
  });
  return getCoverageWeek(weekStartDate);
}

function ensureDateInWeek(weekStartDate: string, date: string): number {
  assertDateOnly(date);
  const weekday = weekdayForDate(date);
  if (dateForWeekday(weekStartDate, weekday) !== date) {
    throw new CoverageDataError("Shift date must be inside the selected week.");
  }
  return weekday;
}

async function validateSlotStart(
  areaId: string,
  weekday: number,
  startTime: string,
) {
  const opening = await getOpening(areaId, weekday);
  if (opening.closed) {
    throw new CoverageDataError("A shift cannot be added to a closed day.");
  }
  const startHour = parseWholeHour(startTime, "Shift start");
  const opensAt = parseWholeHour(opening.opensAt, "Opening time");
  const closesAt = parseWholeHour(opening.closesAt, "Closing time");
  const shiftLengthHours = await getShiftLengthHours();
  const latestStart = closesAt - shiftLengthHours;
  if (latestStart < opensAt) {
    throw new CoverageDataError(
      "The configured shift length is longer than this day's opening hours.",
    );
  }
  if (startHour < opensAt || startHour > latestStart) {
    throw new CoverageDataError(
      `Shift start must be between ${formatHour(opensAt)} and ${formatHour(latestStart)}.`,
    );
  }
  return addHours(startTime, shiftLengthHours);
}

async function getDraftWeek(weekStartDate: string) {
  assertMonday(weekStartDate);
  const [week] = await db
    .select()
    .from(rotaWeeksTable)
    .where(eq(rotaWeeksTable.weekStartDate, weekStartDate))
    .limit(1);
  if (!week) throw new CoverageDataError("Generate this week before editing it.", 404);
  if (week.status === "published") {
    throw new CoverageDataError("Published weeks cannot be changed.", 409);
  }
  return week;
}

async function addManualSlot(
  weekStartDate: string,
  input: { areaId: string; date: string; startTime: string },
) {
  const week = await getDraftWeek(weekStartDate);
  const area = await getArea(input.areaId);
  const weekday = ensureDateInWeek(weekStartDate, input.date);
  const endTime = await validateSlotStart(
    input.areaId,
    weekday,
    input.startTime,
  );
  await db.insert(shiftSlotsTable).values({
    rotaWeekId: week.id,
    areaId: area.id,
    date: input.date,
    startTime: input.startTime,
    endTime,
    source: "manual",
    status: "unfilled",
  });
  return getCoverageWeek(weekStartDate);
}

async function updateSlot(slotId: string, startTime: string) {
  const [row] = await db
    .select({
      slotId: shiftSlotsTable.id,
      areaId: shiftSlotsTable.areaId,
      date: shiftSlotsTable.date,
      weekId: rotaWeeksTable.id,
      weekStartDate: rotaWeeksTable.weekStartDate,
      weekStatus: rotaWeeksTable.status,
    })
    .from(shiftSlotsTable)
    .innerJoin(
      rotaWeeksTable,
      eq(shiftSlotsTable.rotaWeekId, rotaWeeksTable.id),
    )
    .where(eq(shiftSlotsTable.id, slotId))
    .limit(1);
  if (!row) throw new CoverageDataError("Shift slot not found.", 404);
  if (row.weekStatus === "published") {
    throw new CoverageDataError("Published weeks cannot be changed.", 409);
  }
  const weekday = ensureDateInWeek(row.weekStartDate, row.date);
  const endTime = await validateSlotStart(row.areaId, weekday, startTime);
  await db
    .update(shiftSlotsTable)
    .set({ startTime, endTime, source: "manual" })
    .where(eq(shiftSlotsTable.id, slotId));
  return getCoverageWeek(row.weekStartDate);
}

async function deleteSlot(slotId: string) {
  const [row] = await db
    .select({
      slotId: shiftSlotsTable.id,
      weekStartDate: rotaWeeksTable.weekStartDate,
      weekStatus: rotaWeeksTable.status,
    })
    .from(shiftSlotsTable)
    .innerJoin(
      rotaWeeksTable,
      eq(shiftSlotsTable.rotaWeekId, rotaWeeksTable.id),
    )
    .where(eq(shiftSlotsTable.id, slotId))
    .limit(1);
  if (!row) throw new CoverageDataError("Shift slot not found.", 404);
  if (row.weekStatus === "published") {
    throw new CoverageDataError("Published weeks cannot be changed.", 409);
  }
  await db.delete(shiftSlotsTable).where(eq(shiftSlotsTable.id, slotId));
  return getCoverageWeek(row.weekStartDate);
}

export const coverageData = {
  listAreas,
  getDemandDay: buildDemandDay,
  saveDemand,
  copyDemand,
  getCoverageWeek,
  generateCoverageWeek,
  buildRota,
  addManualSlot,
  updateSlot,
  deleteSlot,
};
