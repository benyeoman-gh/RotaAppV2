export type RotaAssignmentReason =
  | "set_shift"
  | "supervisor_cover"
  | "usual_pattern"
  | "contract_top_up"
  | "surplus_contract";

export type RotaSlotSource = "engine" | "manual" | "custom" | "surplus";

export interface RotaAssignmentPattern {
  weekday: number;
  startTime: string;
  areaId: string;
}

export interface RotaAssignmentSetShift extends RotaAssignmentPattern {
  id: string;
  endTime: string;
}

export interface RotaAssignmentStaff {
  userId: string;
  fullName: string;
  roles: string[];
  contractType: "contracted" | "casual";
  contractedHoursPerWeek: number | null;
  shiftType: "standard" | "fixed" | "short";
  approvedAreaIds: string[];
  usualPatterns: RotaAssignmentPattern[];
  setShifts: RotaAssignmentSetShift[];
}

export interface RotaAssignmentSlot {
  id: string;
  areaId: string;
  areaName: string;
  date: string;
  weekday: number;
  startTime: string;
  endTime: string;
  source: RotaSlotSource;
  reason: string | null;
  assignedUserId: string | null;
  assignmentReason: RotaAssignmentReason | null;
}

export interface RotaAssignmentDemand {
  areaId: string;
  date: string;
  hour: number;
  peopleNeeded: number;
}

export interface RotaAssignmentOpening {
  areaId: string;
  areaName: string;
  date: string;
  weekday: number;
  opensAt: string;
  closesAt: string;
  closed: boolean;
}

export interface RotaNeighboringCommitment {
  userId: string;
  date: string;
  startTime: string;
  endTime: string;
}

export interface RotaAssignmentInput {
  slots: RotaAssignmentSlot[];
  staff: RotaAssignmentStaff[];
  demand: RotaAssignmentDemand[];
  openings: RotaAssignmentOpening[];
  neighboringCommitments: RotaNeighboringCommitment[];
  standardShiftHours: number;
  minimumRestHours?: number;
  maximumWorkingDays?: number;
  maximumWeeklyHours?: number;
}

export interface RotaAssignmentResult {
  slots: RotaAssignmentSlot[];
  unfilledCount: number;
  surplusCount: number;
}

interface WorkInterval {
  date: string;
  startTime: string;
  endTime: string;
}

const LONDON_TIME_ZONE = "Europe/London";
const LONDON_OFFSET_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  timeZone: LONDON_TIME_ZONE,
  timeZoneName: "longOffset",
});

function clockMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function londonOffsetMinutes(instantMilliseconds: number): number | null {
  const parts = LONDON_OFFSET_FORMATTER.formatToParts(
    new Date(instantMilliseconds),
  );
  const zone = parts.find((part) => part.type === "timeZoneName")?.value;
  if (!zone) return null;
  if (zone === "GMT" || zone === "GMT+00:00" || zone === "GMT-00:00") return 0;
  const match = /^GMT([+-])(\d{2}):(\d{2})$/.exec(zone);
  if (!match) return null;
  const magnitude = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "+" ? magnitude : -magnitude;
}

function londonLocalMinutes(date: string, time: string): number | null {
  const start = clockMinutes(time);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (start === null || !match) return null;
  const naiveMilliseconds = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Math.floor(start / 60),
    start % 60,
  );
  if (Number.isNaN(naiveMilliseconds)) return null;
  const firstOffset = londonOffsetMinutes(naiveMilliseconds);
  if (firstOffset === null) return null;
  let instant = naiveMilliseconds - firstOffset * 60_000;
  const correctedOffset = londonOffsetMinutes(instant);
  if (correctedOffset === null) return null;
  instant = naiveMilliseconds - correctedOffset * 60_000;
  return Math.floor(instant / 60_000);
}

function intervalMinutes(interval: WorkInterval): { start: number; end: number } | null {
  const start = londonLocalMinutes(interval.date, interval.startTime);
  const end = londonLocalMinutes(interval.date, interval.endTime);
  if (start === null || end === null || end <= start) return null;
  return { start, end };
}

function durationHours(slot: RotaAssignmentSlot): number {
  const start = clockMinutes(slot.startTime);
  const end = clockMinutes(slot.endTime);
  return start === null || end === null || end <= start
    ? 0
    : (end - start) / 60;
}

function isManager(staff: RotaAssignmentStaff): boolean {
  return staff.roles.includes("Manager");
}

function isSupervisor(staff: RotaAssignmentStaff): boolean {
  return staff.roles.includes("Supervisor");
}

function isEligibleContractedStandard(
  staff: RotaAssignmentStaff,
  areaId: string,
): boolean {
  return (
    !isManager(staff) &&
    staff.contractType === "contracted" &&
    staff.shiftType === "standard" &&
    staff.approvedAreaIds.includes(areaId)
  );
}

function demandScore(
  slot: Pick<RotaAssignmentSlot, "areaId" | "date" | "startTime" | "endTime">,
  demand: RotaAssignmentDemand[],
): number {
  const start = clockMinutes(slot.startTime);
  const end = clockMinutes(slot.endTime);
  if (start === null || end === null) return 0;
  return demand.reduce(
    (total, row) =>
      row.areaId === slot.areaId &&
      row.date === slot.date &&
      row.hour * 60 >= start &&
      row.hour * 60 + 60 <= end
        ? total + row.peopleNeeded
        : total,
    0,
  );
}

function startDistance(
  staff: RotaAssignmentStaff,
  slot: RotaAssignmentSlot,
): number {
  const patterns = staff.usualPatterns.filter(
    (pattern) =>
      pattern.weekday === slot.weekday && pattern.areaId === slot.areaId,
  );
  if (patterns.length === 0) return Number.POSITIVE_INFINITY;
  const slotStart = clockMinutes(slot.startTime);
  if (slotStart === null) return Number.POSITIVE_INFINITY;
  return Math.min(
    ...patterns.map((pattern) =>
      Math.abs((clockMinutes(pattern.startTime) ?? slotStart) - slotStart),
    ),
  );
}

function compareSlotsByDemand(
  demand: RotaAssignmentDemand[],
): (left: RotaAssignmentSlot, right: RotaAssignmentSlot) => number {
  return (left, right) =>
    demandScore(right, demand) - demandScore(left, demand) ||
    left.date.localeCompare(right.date) ||
    left.startTime.localeCompare(right.startTime) ||
    left.areaId.localeCompare(right.areaId);
}

function hasMinimumRest(
  proposed: WorkInterval,
  existing: WorkInterval[],
  minimumRestMinutes: number,
): boolean {
  const next = intervalMinutes(proposed);
  if (!next) return false;
  for (const work of existing) {
    const current = intervalMinutes(work);
    if (!current) return false;
    if (
      current.start < next.end &&
      next.start < current.end
    ) {
      return false;
    }
    if (
      next.start >= current.end &&
      next.start - current.end < minimumRestMinutes
    ) {
      return false;
    }
    if (
      current.start >= next.end &&
      current.start - next.end < minimumRestMinutes
    ) {
      return false;
    }
  }
  return true;
}

function isValidOpeningTime(value: string): boolean {
  const minute = clockMinutes(value);
  return minute !== null && minute % 60 === 0;
}

function makeSurplusSlot(
  opening: RotaAssignmentOpening,
  startTime: string,
  endTime: string,
  sequence: number,
): RotaAssignmentSlot {
  return {
    id: `generated-surplus-${sequence}`,
    areaId: opening.areaId,
    areaName: opening.areaName,
    date: opening.date,
    weekday: opening.weekday,
    startTime,
    endTime,
    source: "surplus",
    reason: null,
    assignedUserId: null,
    assignmentReason: null,
  };
}

/**
 * Assigns draft slots in policy order. This module is deliberately pure:
 * callers supply all staff, demand, opening hours, and neighboring commitments.
 */
export function assignRotaSlots(input: RotaAssignmentInput): RotaAssignmentResult {
  if (!Number.isInteger(input.standardShiftHours) || input.standardShiftHours < 1) {
    throw new Error("Standard shift length must be a positive whole number.");
  }

  const minimumRestMinutes = (input.minimumRestHours ?? 11) * 60;
  const maximumWorkingDays = input.maximumWorkingDays ?? 5;
  const maximumWeeklyHours = input.maximumWeeklyHours ?? 40;
  const staffById = new Map(input.staff.map((staff) => [staff.userId, staff]));
  const slots = input.slots
    .filter((slot) => slot.source !== "surplus")
    .map((slot) => ({
      ...slot,
      assignedUserId: slot.source === "manual" ? slot.assignedUserId : null,
      assignmentReason: slot.source === "manual" ? slot.assignmentReason : null,
    }));
  const existingByUser = new Map<string, WorkInterval[]>();
  const weeklyHoursByUser = new Map<string, number>();
  const workingDatesByUser = new Map<string, Set<string>>();

  for (const commitment of input.neighboringCommitments) {
    existingByUser.set(commitment.userId, [
      ...(existingByUser.get(commitment.userId) ?? []),
      commitment,
    ]);
  }
  for (const slot of slots) {
    if (slot.source !== "manual" || !slot.assignedUserId) continue;
    existingByUser.set(slot.assignedUserId, [
      ...(existingByUser.get(slot.assignedUserId) ?? []),
      slot,
    ]);
    weeklyHoursByUser.set(
      slot.assignedUserId,
      (weeklyHoursByUser.get(slot.assignedUserId) ?? 0) + durationHours(slot),
    );
    workingDatesByUser.set(
      slot.assignedUserId,
      new Set([
        ...(workingDatesByUser.get(slot.assignedUserId) ?? []),
        slot.date,
      ]),
    );
  }

  const recordAssignment = (
    slot: RotaAssignmentSlot,
    staff: RotaAssignmentStaff,
    reason: RotaAssignmentReason,
  ) => {
    slot.assignedUserId = staff.userId;
    slot.assignmentReason = reason;
    existingByUser.set(staff.userId, [
      ...(existingByUser.get(staff.userId) ?? []),
      slot,
    ]);
    weeklyHoursByUser.set(
      staff.userId,
      (weeklyHoursByUser.get(staff.userId) ?? 0) + durationHours(slot),
    );
    workingDatesByUser.set(
      staff.userId,
      new Set([
        ...(workingDatesByUser.get(staff.userId) ?? []),
        slot.date,
      ]),
    );
  };

  const canTake = (
    slot: RotaAssignmentSlot,
    staff: RotaAssignmentStaff,
    allowedShiftTypes: RotaAssignmentStaff["shiftType"][],
  ): boolean => {
    if (
      isManager(staff) ||
      staff.contractType !== "contracted" ||
      !allowedShiftTypes.includes(staff.shiftType) ||
      !staff.approvedAreaIds.includes(slot.areaId) ||
      slot.assignedUserId !== null
    ) {
      return false;
    }
    const hours = durationHours(slot);
    if (hours <= 0) return false;
    const plannedHours = weeklyHoursByUser.get(staff.userId) ?? 0;
    if (plannedHours + hours > maximumWeeklyHours) return false;
    const workDates = workingDatesByUser.get(staff.userId) ?? new Set<string>();
    if (
      workDates.has(slot.date) ||
      workDates.size >= maximumWorkingDays
    ) {
      return false;
    }
    const currentIntervals = existingByUser.get(staff.userId) ?? [];
    return hasMinimumRest(
      slot,
      currentIntervals,
      minimumRestMinutes,
    );
  };

  const fixedSlots = slots
    .filter(
      (slot) =>
        slot.source === "custom" &&
        slot.reason?.startsWith("set_shift:"),
    )
    .sort(
      (left, right) =>
        left.date.localeCompare(right.date) ||
        left.startTime.localeCompare(right.startTime),
    );

  // (a) Fixed and Short shifts stay attached to their own validated set shift.
  for (const slot of fixedSlots) {
    const setShiftId = slot.reason?.slice("set_shift:".length);
    const owner = input.staff.find((staff) =>
      staff.setShifts.some((shift) => shift.id === setShiftId),
    );
    if (
      !owner ||
      !canTake(slot, owner, [owner.shiftType]) ||
      !["fixed", "short"].includes(owner.shiftType)
    ) {
      continue;
    }
    recordAssignment(slot, owner, "set_shift");
  }

  const openingSlots = input.openings.filter((opening) => !opening.closed);
  let surplusSequence = 0;

  const availableStandardSupervisors = (areaId: string) =>
    input.staff
      .filter(
        (staff) =>
          isSupervisor(staff) &&
          isEligibleContractedStandard(staff, areaId),
      )
      .sort((left, right) => left.fullName.localeCompare(right.fullName));

  // (b) Ensure one assigned supervisor covers each open department-day.
  for (const opening of openingSlots) {
    const covered = slots.some((slot) => {
      if (
        slot.date !== opening.date ||
        slot.areaId !== opening.areaId ||
        !slot.assignedUserId
      ) {
        return false;
      }
      const assigned = staffById.get(slot.assignedUserId);
      return assigned ? isSupervisor(assigned) : false;
    });
    if (covered) continue;

    const availableSlots = slots
      .filter(
        (slot) =>
          slot.source === "engine" &&
          slot.date === opening.date &&
          slot.areaId === opening.areaId &&
          slot.assignedUserId === null,
      )
      .sort((left, right) => {
        const leftDistance = Math.min(
          ...availableStandardSupervisors(opening.areaId).map((staff) =>
            startDistance(staff, left),
          ),
        );
        const rightDistance = Math.min(
          ...availableStandardSupervisors(opening.areaId).map((staff) =>
            startDistance(staff, right),
          ),
        );
        return (
          leftDistance - rightDistance ||
          compareSlotsByDemand(input.demand)(left, right)
        );
      });

    let assigned = false;
    for (const staff of availableStandardSupervisors(opening.areaId)) {
      const existingSlot = availableSlots.find((slot) =>
        canTake(slot, staff, ["standard"]),
      );
      if (existingSlot) {
        recordAssignment(existingSlot, staff, "supervisor_cover");
        assigned = true;
        break;
      }

      const open = clockMinutes(opening.opensAt);
      const close = clockMinutes(opening.closesAt);
      if (
        open === null ||
        close === null ||
        !isValidOpeningTime(opening.opensAt) ||
        !isValidOpeningTime(opening.closesAt) ||
        close - open < input.standardShiftHours * 60
      ) {
        continue;
      }
      const preferred = staff.usualPatterns.find(
        (pattern) =>
          pattern.weekday === opening.weekday &&
          pattern.areaId === opening.areaId,
      )?.startTime;
      const starts = Array.from(
        { length: close - open - input.standardShiftHours * 60 + 1 },
        (_, offset) => open + offset,
      )
        .filter((minute) => minute % 60 === 0)
        .sort((left, right) => {
          const preferredMinutes =
            preferred === undefined ? null : clockMinutes(preferred);
          const preferredDistance =
            preferredMinutes === null
              ? Number.POSITIVE_INFINITY
              : Math.abs(left - preferredMinutes) -
                Math.abs(right - preferredMinutes);
          return preferredDistance || right - left;
        });
      const candidates = starts.map((start) =>
        makeSurplusSlot(
          opening,
          `${String(Math.floor(start / 60)).padStart(2, "0")}:00`,
          `${String(Math.floor(start / 60) + input.standardShiftHours).padStart(2, "0")}:00`,
          ++surplusSequence,
        ),
      );
      candidates.sort(
        (left, right) =>
          demandScore(right, input.demand) - demandScore(left, input.demand) ||
          left.startTime.localeCompare(right.startTime),
      );
      const candidate = candidates.find((slot) =>
        canTake(slot, staff, ["standard"]),
      );
      if (candidate) {
        slots.push(candidate);
        recordAssignment(candidate, staff, "supervisor_cover");
        assigned = true;
        break;
      }
    }
    if (!assigned) continue;
  }

  // (c) Match Standard staff and Supervisors to their usual day/area/time.
  const matchingSlots = slots
    .filter(
      (slot) =>
        slot.source === "engine" && slot.assignedUserId === null,
    )
    .sort(compareSlotsByDemand(input.demand));
  for (const slot of matchingSlots) {
    const candidates = input.staff
      .filter(
        (staff) =>
          isEligibleContractedStandard(staff, slot.areaId) &&
          staff.usualPatterns.some(
            (pattern) =>
              pattern.weekday === slot.weekday &&
              pattern.areaId === slot.areaId,
          ) &&
          canTake(slot, staff, ["standard"]),
      )
      .sort(
        (left, right) =>
          startDistance(left, slot) - startDistance(right, slot) ||
          left.fullName.localeCompare(right.fullName),
      );
    if (candidates[0]) {
      recordAssignment(slot, candidates[0], "usual_pattern");
    }
  }

  // (d) Use remaining demand slots to bring contracted Standard staff up to
  // their weekly hours. Busier slots are handled first.
  const topUpSlots = slots
    .filter(
      (slot) =>
        slot.source === "engine" && slot.assignedUserId === null,
    )
    .sort(compareSlotsByDemand(input.demand));
  for (const slot of topUpSlots) {
    const slotHours = durationHours(slot);
    const candidates = input.staff
      .filter((staff) => {
        const target = staff.contractedHoursPerWeek ?? 0;
        return (
          isEligibleContractedStandard(staff, slot.areaId) &&
          target > (weeklyHoursByUser.get(staff.userId) ?? 0) &&
          canTake(slot, staff, ["standard"])
        );
      })
      .sort((left, right) => {
        const leftGap =
          (left.contractedHoursPerWeek ?? 0) -
          (weeklyHoursByUser.get(left.userId) ?? 0);
        const rightGap =
          (right.contractedHoursPerWeek ?? 0) -
          (weeklyHoursByUser.get(right.userId) ?? 0);
        const leftOvershoot = Math.max(0, slotHours - leftGap);
        const rightOvershoot = Math.max(0, slotHours - rightGap);
        return (
          leftOvershoot - rightOvershoot ||
          rightGap - leftGap ||
          left.fullName.localeCompare(right.fullName)
        );
      });
    if (candidates[0]) {
      recordAssignment(slot, candidates[0], "contract_top_up");
    }
  }

  // (e) When coverage demand does not provide enough slots, add whole-hour
  // Standard shifts in the busiest open periods to meet contracted hours.
  const surplusStaff = input.staff
    .filter(
      (staff) =>
        !isManager(staff) &&
        staff.contractType === "contracted" &&
        staff.shiftType === "standard" &&
        (staff.contractedHoursPerWeek ?? 0) > 0,
    )
    .sort((left, right) => left.fullName.localeCompare(right.fullName));

  for (const staff of surplusStaff) {
    const target = Math.min(
      staff.contractedHoursPerWeek ?? 0,
      maximumWeeklyHours,
    );
    while ((weeklyHoursByUser.get(staff.userId) ?? 0) < target) {
      const workDates = workingDatesByUser.get(staff.userId) ?? new Set<string>();
      if (workDates.size >= maximumWorkingDays) break;
      const candidates: Array<{
        slot: RotaAssignmentSlot;
        score: number;
        patternDistance: number;
      }> = [];

      for (const opening of openingSlots) {
        if (
          workDates.has(opening.date) ||
          !staff.approvedAreaIds.includes(opening.areaId)
        ) {
          continue;
        }
        const open = clockMinutes(opening.opensAt);
        const close = clockMinutes(opening.closesAt);
        if (
          open === null ||
          close === null ||
          !isValidOpeningTime(opening.opensAt) ||
          !isValidOpeningTime(opening.closesAt) ||
          close - open < input.standardShiftHours * 60
        ) {
          continue;
        }
        const validStarts = Array.from(
          { length: close - open - input.standardShiftHours * 60 + 1 },
          (_, offset) => open + offset,
        ).filter((minute) => minute % 60 === 0);
        for (const start of validStarts) {
          const startTime = `${String(Math.floor(start / 60)).padStart(2, "0")}:00`;
          const endTime = `${String(Math.floor(start / 60) + input.standardShiftHours).padStart(2, "0")}:00`;
          const slot = makeSurplusSlot(
            opening,
            startTime,
            endTime,
            ++surplusSequence,
          );
          if (!canTake(slot, staff, ["standard"])) continue;
          const pattern = staff.usualPatterns.find(
            (row) =>
              row.weekday === opening.weekday &&
              row.areaId === opening.areaId,
          );
          const patternDistance =
            pattern === undefined
              ? Number.POSITIVE_INFINITY
              : Math.abs(
                  (clockMinutes(pattern.startTime) ?? start) - start,
                );
          candidates.push({
            slot,
            score: demandScore(slot, input.demand),
            patternDistance,
          });
        }
      }

      candidates.sort(
        (left, right) =>
          right.score - left.score ||
          left.patternDistance - right.patternDistance ||
          left.slot.date.localeCompare(right.slot.date) ||
          left.slot.startTime.localeCompare(right.slot.startTime) ||
          left.slot.areaId.localeCompare(right.slot.areaId),
      );
      const next = candidates[0];
      if (!next) break;
      slots.push(next.slot);
      recordAssignment(next.slot, staff, "surplus_contract");
    }
  }

  const resultSlots = slots.filter((slot) => slot.source !== "manual" || slot.id);
  return {
    slots: resultSlots,
    unfilledCount: resultSlots.filter((slot) => !slot.assignedUserId).length,
    surplusCount: resultSlots.filter((slot) => slot.source === "surplus").length,
  };
}
