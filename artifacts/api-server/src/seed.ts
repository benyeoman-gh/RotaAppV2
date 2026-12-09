import { eq, inArray, like } from "drizzle-orm";
import {
  authSessionsTable,
  areasTable,
  coverageDemandDefaultTable,
  db,
  openingHoursTable,
  permissionsTable,
  rolePermissionsTable,
  rotaWeeksTable,
  rolesTable,
  settingsTable,
  setShiftsTable,
  staffAreaApprovalsTable,
  staffProfilesTable,
  usualPatternsTable,
  userRolesTable,
  usersTable,
  pool,
} from "@workspace/db";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { coverageData } from "./lib/coverage-data";
import { hashPassword } from "./lib/passwords";
import { logger } from "./lib/logger";
import {
  validateSetShiftRows,
  validateUsualPatternRows,
} from "./lib/staff-scheduling";
import { parseMirrorTeamCsv, type MirrorTeamPerson } from "./lib/mirror-team";

if (process.env.NODE_ENV === "production") {
  throw new Error("Test accounts cannot be seeded in production.");
}

const TEST_PASSWORD = "RotaTest!2026";

const roleDefinitions = [
  { id: "administrator", name: "Administrator" },
  { id: "manager", name: "Manager" },
  { id: "supervisor", name: "Supervisor" },
  { id: "staff", name: "Staff" },
];

const permissionDefinitions = [
  ["manage_users", "Manage users", "View and manage staff accounts."],
  ["manage_roles", "Manage roles", "Assign roles and manage role permissions."],
  ["manage_settings", "Manage settings", "Edit club settings and opening hours."],
  ["manage_areas", "Manage areas", "Add, rename, and retire club areas."],
  ["build_rota", "Build rota", "Build staff rota schedules."],
  ["publish_rota", "Publish rota", "Publish rota schedules."],
  ["approve_shift_applications", "Approve shift applications", "Review applications for open shifts."],
  ["approve_swaps", "Approve swaps", "Review shift swap requests."],
  ["approve_hours_requests", "Approve hours requests", "Review additional hours requests."],
  ["record_actual_times", "Record actual times", "Record the actual start and finish of work."],
  ["manage_contracts", "Manage contracts", "Manage staff contract terms."],
  ["manage_staff_areas", "Manage staff areas", "Manage staff area approvals."],
  ["approve_leave", "Approve leave", "Review staff leave requests."],
  ["override_hours_cap", "Override hours cap", "Override weekly hours limits."],
  ["view_activity_log", "View activity log", "View the administrative activity history."],
  ["manage_cover", "Manage cover", "Manage cover for unfilled work."],
  ["manage_rota_settings", "Manage rota settings", "Manage rota-specific operating settings."],
  ["view_addresses", "View staff addresses", "View another staff member's address."],
  ["decide_withdrawals", "Decide withdrawals", "Decide shift withdrawal requests."],
  ["view_insights_all", "View all insights", "View club-wide staff insights."],
  ["view_rota", "View rota", "View published rota information."],
  ["view_own_shifts", "View own shifts", "View personal shift information."],
  ["apply_for_shifts", "Apply for shifts", "Apply for available shifts."],
  ["request_swaps", "Request swaps", "Request a shift swap."],
  ["report_sickness", "Report sickness", "Report sickness-related absence."],
  ["request_leave", "Request leave", "Request time away from work."],
  ["edit_own_contact_details", "Edit own contact details", "Edit permitted contact fields on one's own profile."],
  ["view_own_insights", "View own insights", "View personal staff insights."],
] as const;

const rolePermissionIds: Record<string, string[]> = {
  administrator: permissionDefinitions.map(([id]) => id),
  manager: [
    "build_rota",
    "publish_rota",
    "approve_shift_applications",
    "approve_swaps",
    "approve_hours_requests",
    "record_actual_times",
    "manage_contracts",
    "manage_staff_areas",
    "approve_leave",
    "override_hours_cap",
    "view_activity_log",
    "manage_cover",
    "manage_rota_settings",
    "view_addresses",
    "decide_withdrawals",
    "view_insights_all",
  ],
  supervisor: [
    "build_rota",
    "publish_rota",
    "approve_shift_applications",
    "approve_swaps",
    "approve_hours_requests",
    "record_actual_times",
    "view_insights_all",
  ],
  staff: [
    "view_rota",
    "view_own_shifts",
    "apply_for_shifts",
    "request_swaps",
    "report_sickness",
    "request_leave",
    "edit_own_contact_details",
    "view_own_insights",
  ],
};

const mirrorCsvPath = fileURLToPath(
  new URL("../../../docs/seed/mirror-team.csv", import.meta.url),
);

const settings = {
  weeklyHoursCap: 40,
  withdrawalNoticeHours: 48,
  autoSelectHours: 48,
  urgentShiftHours: 24,
  contractedFirstPriority: false,
  contractedHoursPresets: [24, 32, 40],
  weekStarts: "Monday",
  shiftLengthHours: 8,
  paidBreakMinutes: 30,
  minRestHours: 11,
  minDaysOffPerWeek: 2,
};

function nextMondayStartDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  const date = new Date(
    `${part("year")}-${part("month")}-${part("day")}T00:00:00.000Z`,
  );
  const weekday = date.getUTCDay();
  date.setUTCDate(date.getUTCDate() + ((8 - weekday) % 7 || 7));
  return date.toISOString().slice(0, 10);
}

function rolesForPerson(person: MirrorTeamPerson): string[] {
  if (person.role === "Manager") return ["manager", "staff"];
  if (person.role === "Supervisor") return ["supervisor"];
  return ["staff"];
}

const demandProfiles = {
  restaurantWeekday: [
    { start: 7, end: 10, people: 3 },
    { start: 10, end: 12, people: 3 },
    { start: 12, end: 15, people: 7 },
    { start: 15, end: 18, people: 3 },
    { start: 18, end: 22, people: 7 },
    { start: 22, end: 23, people: 3 },
  ],
  restaurantSaturday: [
    { start: 7, end: 10, people: 3 },
    { start: 10, end: 12, people: 4 },
    { start: 12, end: 15, people: 9 },
    { start: 15, end: 18, people: 4 },
    { start: 18, end: 22, people: 9 },
    { start: 22, end: 23, people: 3 },
  ],
  restaurantSunday: [
    { start: 7, end: 10, people: 3 },
    { start: 10, end: 12, people: 4 },
    { start: 12, end: 16, people: 10 },
    { start: 16, end: 20, people: 4 },
  ],
  barMonThu: [
    { start: 7, end: 11, people: 2 },
    { start: 11, end: 17, people: 3 },
    { start: 17, end: 23, people: 5 },
  ],
  barFriSat: [
    { start: 7, end: 11, people: 2 },
    { start: 11, end: 17, people: 4 },
    { start: 17, end: 23, people: 7 },
  ],
  barSunday: [
    { start: 7, end: 11, people: 2 },
    { start: 11, end: 17, people: 5 },
    { start: 17, end: 20, people: 3 },
  ],
};

async function seed(): Promise<void> {
  const areaIds = new Map<string, string>();
  const people = parseMirrorTeamCsv(await readFile(mirrorCsvPath, "utf8"));
  const adminEmail = "admin@phylliscourt.test";
  if (people.some((person) => person.email === adminEmail)) {
    throw new Error("The mirror-team CSV must not replace the Administrator account.");
  }
  const coverageWeekStartDate = nextMondayStartDate();
  const [existingCoverageWeek] = await db
    .select({ status: rotaWeeksTable.status })
    .from(rotaWeeksTable)
    .where(eq(rotaWeeksTable.weekStartDate, coverageWeekStartDate))
    .limit(1);
  if (existingCoverageWeek?.status === "published") {
    throw new Error(
      `Cannot seed mirror-team accounts because coverage week ${coverageWeekStartDate} is already published.`,
    );
  }

  await db.transaction(async (tx) => {
    for (const role of roleDefinitions) {
      await tx
        .insert(rolesTable)
        .values(role)
        .onConflictDoNothing({ target: rolesTable.id });
    }

    for (const [id, name, description] of permissionDefinitions) {
      await tx
        .insert(permissionsTable)
        .values({ id, name, description })
        .onConflictDoNothing({ target: permissionsTable.id });
    }

    for (const [roleId, permissionIds] of Object.entries(rolePermissionIds)) {
      const existing = await tx
        .select({ permissionId: rolePermissionsTable.permissionId })
        .from(rolePermissionsTable)
        .where(eq(rolePermissionsTable.roleId, roleId));
      const existingIds = new Set(existing.map((row) => row.permissionId));
      const missingIds = permissionIds.filter((id) => !existingIds.has(id));
      if (missingIds.length > 0) {
        await tx
          .insert(rolePermissionsTable)
          .values(
            missingIds.map((permissionId) => ({ roleId, permissionId })),
          )
          .onConflictDoNothing();
      }
    }

    for (const [id, name] of [
      ["area-bar", "Bar"],
      ["area-restaurant", "Restaurant"],
      ["area-management", "Management"],
    ]) {
      await tx
        .insert(areasTable)
        .values({ id, name })
        .onConflictDoNothing();
      areaIds.set(name, id);
    }

    for (const areaId of areaIds.values()) {
      for (let weekday = 1; weekday <= 7; weekday += 1) {
        const isSunday = weekday === 7;
        await tx
          .insert(openingHoursTable)
          .values({
            areaId,
            weekday,
            opensAt: "07:00",
            closesAt: isSunday ? "20:00" : "23:00",
            closed: false,
          })
          .onConflictDoNothing();
      }
    }

    const coverageDemandRows: Array<{
      areaId: string;
      weekday: number;
      hour: number;
      peopleNeeded: number;
    }> = [];
    for (let weekday = 1; weekday <= 7; weekday += 1) {
      const restaurantProfile =
        weekday === 7
          ? demandProfiles.restaurantSunday
          : weekday === 6
            ? demandProfiles.restaurantSaturday
            : demandProfiles.restaurantWeekday;
      const barProfile =
        weekday === 7
          ? demandProfiles.barSunday
          : weekday >= 5
            ? demandProfiles.barFriSat
            : demandProfiles.barMonThu;
      for (const [areaName, profile] of [
        ["Restaurant", restaurantProfile],
        ["Bar", barProfile],
      ] as const) {
        const areaId = areaIds.get(areaName);
        if (!areaId) throw new Error(`Missing seeded area ${areaName}`);
        const closingHour = weekday === 7 ? 20 : 23;
        for (let hour = 7; hour < closingHour; hour += 1) {
          const profileRow = profile.find(
            (row) => hour >= row.start && hour < row.end,
          );
          coverageDemandRows.push({
            areaId,
            weekday,
            hour,
            peopleNeeded: profileRow?.people ?? 0,
          });
        }
      }
    }
    await tx
      .insert(coverageDemandDefaultTable)
      .values(coverageDemandRows)
      .onConflictDoNothing();

    for (const [key, value] of Object.entries(settings)) {
      const [existing] = await tx
        .select({ value: settingsTable.value })
        .from(settingsTable)
        .where(eq(settingsTable.key, key));
      if (
        key === "contractedHoursPresets" &&
        JSON.stringify(existing?.value) === JSON.stringify([10, 20, 30, 40])
      ) {
        await tx
          .update(settingsTable)
          .set({ value })
          .where(eq(settingsTable.key, key));
        continue;
      }
      await tx
        .insert(settingsTable)
        .values({ key, value })
        .onConflictDoNothing({ target: settingsTable.key });
    }
  });

  const openings = await db
    .select({
      areaId: openingHoursTable.areaId,
      weekday: openingHoursTable.weekday,
      opensAt: openingHoursTable.opensAt,
      closesAt: openingHoursTable.closesAt,
      closed: openingHoursTable.closed,
    })
    .from(openingHoursTable)
    .where(inArray(openingHoursTable.areaId, [...areaIds.values()]));

  const validationProblems: string[] = [];
  const validatedPeople = people.map((person) => {
    const areaIdFor = (name: string, field: string) => {
      const id = areaIds.get(name);
      if (!id) validationProblems.push(`${person.fullName} (${person.email}) ${field}: unknown area "${name}".`);
      return id ?? "";
    };
    const approvedAreaIds = person.approvedAreas.map((name) =>
      areaIdFor(name, "approved_areas"),
    );
    const usualPatterns = person.usualPatterns.map((row) => ({
      weekday: row.weekday,
      startTime: row.startTime,
      areaId: areaIdFor(row.areaName, "usual_pattern"),
    }));
    const setShifts = person.setShifts.map((row) => ({
      weekday: row.weekday,
      startTime: row.startTime,
      endTime: row.endTime,
      areaId: areaIdFor(row.areaName, "set_shifts"),
    }));
    const usualPatternError = validateUsualPatternRows({
      rows: usualPatterns,
      shiftType: person.shiftType,
      contractType: person.contractType,
      isManager: person.role === "Manager",
      approvedAreaIds,
      openings,
    });
    const setShiftError = validateSetShiftRows({
      rows: setShifts,
      shiftType: person.shiftType,
      approvedAreaIds,
      openings,
    });
    if (usualPatternError) {
      validationProblems.push(
        `${person.fullName} (${person.email}) usual_pattern: ${usualPatternError}`,
      );
    }
    if (setShiftError) {
      validationProblems.push(
        `${person.fullName} (${person.email}) set_shifts: ${setShiftError}`,
      );
    }
    return { person, approvedAreaIds, usualPatterns, setShifts };
  });
  if (validationProblems.length > 0) {
    throw new Error(
      `Mirror-team validation failed; no staff records were changed:\n${validationProblems
        .map((problem) => `- ${problem}`)
        .join("\n")}`,
    );
  }

  const passwordHash = await hashPassword(TEST_PASSWORD);
  await db.transaction(async (tx) => {
    const [administrator] = await tx
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.email, adminEmail))
      .limit(1);
    if (!administrator) {
      const [createdAdmin] = await tx
        .insert(usersTable)
        .values({
          email: adminEmail,
          passwordHash,
          active: true,
        })
        .returning({ id: usersTable.id });
      if (!createdAdmin) throw new Error("Unable to create the initial Administrator account.");
      await tx.insert(staffProfilesTable).values({
        userId: createdAdmin.id,
        fullName: "Alex Administrator",
        phone: "07700 900001",
        postcode: "ZZ1 1ZZ",
        address: "1 Example Street, Testville",
        emergencyContactName: "Example Contact",
        emergencyContactPhone: "07700 900099",
        under18: false,
        contractType: "contracted",
        contractedHoursPerWeek: 40,
        overtimeEntitled: true,
        homeAreaId: null,
        shiftType: "standard",
      });
      await tx.insert(userRolesTable).values({
        userId: createdAdmin.id,
        roleId: "administrator",
      });
      const managementAreaId = areaIds.get("Management");
      if (!managementAreaId) throw new Error("Missing seeded Management area.");
      await tx.insert(staffAreaApprovalsTable).values({
        userId: createdAdmin.id,
        areaId: managementAreaId,
      });
    }

    const importedEmails = new Set(people.map((person) => person.email));
    const oldTestUsers = await tx
      .select({ id: usersTable.id, email: usersTable.email })
      .from(usersTable)
      .where(like(usersTable.email, "%@phylliscourt.test"));
    const deactivateIds = oldTestUsers
      .filter(
        (user) =>
          user.email !== adminEmail && !importedEmails.has(user.email),
      )
      .map((user) => user.id);
    if (deactivateIds.length > 0) {
      await tx
        .update(usersTable)
        .set({ active: false })
        .where(inArray(usersTable.id, deactivateIds));
      await tx
        .delete(authSessionsTable)
        .where(inArray(authSessionsTable.userId, deactivateIds));
    }

    for (const { person, approvedAreaIds, usualPatterns, setShifts } of validatedPeople) {
      await tx
        .insert(usersTable)
        .values({
          email: person.email,
          passwordHash,
          active: true,
        })
        .onConflictDoUpdate({
          target: usersTable.email,
          set: { passwordHash, active: true },
        });
      const [user] = await tx
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, person.email))
        .limit(1);
      if (!user) throw new Error(`Unable to seed test user ${person.email}.`);

      await tx
        .delete(authSessionsTable)
        .where(eq(authSessionsTable.userId, user.id));
      await tx
        .insert(staffProfilesTable)
        .values({
          userId: user.id,
          fullName: person.fullName,
          phone: person.phone,
          postcode: person.postcode,
          address: null,
          emergencyContactName: null,
          emergencyContactPhone: null,
          under18: person.under18,
          contractType: person.contractType,
          contractedHoursPerWeek: person.contractedHoursPerWeek,
          overtimeEntitled: person.overtimeEntitled,
          homeAreaId: areaIds.get(person.homeArea) ?? null,
          shiftType: person.shiftType,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: staffProfilesTable.userId,
          set: {
            fullName: person.fullName,
            phone: person.phone,
            postcode: person.postcode,
            address: null,
            emergencyContactName: null,
            emergencyContactPhone: null,
            under18: person.under18,
            contractType: person.contractType,
            contractedHoursPerWeek: person.contractedHoursPerWeek,
            overtimeEntitled: person.overtimeEntitled,
            homeAreaId: areaIds.get(person.homeArea) ?? null,
            shiftType: person.shiftType,
            updatedAt: new Date(),
          },
        });

      await tx.delete(userRolesTable).where(eq(userRolesTable.userId, user.id));
      await tx.insert(userRolesTable).values(
        rolesForPerson(person).map((roleId) => ({
          userId: user.id,
          roleId,
        })),
      );

      await tx
        .delete(staffAreaApprovalsTable)
        .where(eq(staffAreaApprovalsTable.userId, user.id));
      await tx.insert(staffAreaApprovalsTable).values(
        approvedAreaIds.map((areaId) => ({ userId: user.id, areaId })),
      );

      await tx
        .delete(usualPatternsTable)
        .where(eq(usualPatternsTable.userId, user.id));
      if (usualPatterns.length > 0) {
        await tx.insert(usualPatternsTable).values(
          usualPatterns.map((row) => ({ ...row, userId: user.id })),
        );
      }

      await tx
        .delete(setShiftsTable)
        .where(eq(setShiftsTable.userId, user.id));
      if (setShifts.length > 0) {
        await tx.insert(setShiftsTable).values(
          setShifts.map((row) => ({ ...row, userId: user.id })),
        );
      }
    }
  });

  const coverageWeek = await coverageData.generateCoverageWeek(
    coverageWeekStartDate,
  );
  const customSetShiftCount = coverageWeek.areas
    .flatMap((area) => area.days)
    .flatMap((day) => day.slots)
    .filter(
      (slot) =>
        slot.source === "custom" && slot.reason?.startsWith("set_shift:"),
    ).length;
  const expectedSetShiftCount = validatedPeople.reduce(
    (count, item) => count + item.setShifts.length,
    0,
  );
  if (customSetShiftCount !== expectedSetShiftCount) {
    throw new Error(
      `Coverage generated ${customSetShiftCount} set-shift slots; expected ${expectedSetShiftCount}.`,
    );
  }

  logger.info(
    {
      accountCount: people.length,
      areaCount: areaIds.size,
      coverageWeekStartDate,
      customSetShiftCount,
    },
    "Rota app V2 mirror test team seeded",
  );
}

try {
  await seed();
} catch (error) {
  logger.error({ err: error }, "Failed to seed Rota app V2 test data");
  process.exitCode = 1;
} finally {
  await pool.end();
}
