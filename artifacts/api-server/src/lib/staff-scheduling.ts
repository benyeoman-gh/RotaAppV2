export interface SetShiftInput {
  weekday: number;
  startTime: string;
  endTime: string;
  areaId: string;
}

export interface UsualPatternInput {
  weekday: number;
  startTime: string;
  areaId: string;
}

export interface OpeningWindow {
  areaId: string;
  weekday: number;
  opensAt: string;
  closesAt: string;
  closed: boolean;
}

function clockMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function fitsOpening(
  areaId: string,
  weekday: number,
  start: number,
  end: number,
  openings: OpeningWindow[],
): boolean {
  const opening = openings.find(
    (row) => row.areaId === areaId && row.weekday === weekday,
  );
  if (!opening || opening.closed) return false;
  const opensAt = clockMinutes(opening.opensAt);
  const closesAt = clockMinutes(opening.closesAt);
  return opensAt !== null && closesAt !== null && start >= opensAt && end <= closesAt;
}

export function validateSetShiftRows(input: {
  rows: SetShiftInput[];
  shiftType: "standard" | "fixed" | "short";
  approvedAreaIds: string[];
  openings: OpeningWindow[];
}): string | null {
  const { rows, shiftType, approvedAreaIds, openings } = input;
  if (rows.length > 0 && shiftType === "standard") {
    return "Set shifts are only available for Fixed or Short staff.";
  }

  for (const row of rows) {
    if (!Number.isInteger(row.weekday) || row.weekday < 1 || row.weekday > 7) {
      return "Choose a day from Monday to Sunday.";
    }
    if (!approvedAreaIds.includes(row.areaId)) {
      return "Every set-shift area must be approved for this staff member.";
    }
    const start = clockMinutes(row.startTime);
    const end = clockMinutes(row.endTime);
    if (
      start === null ||
      end === null ||
      start % 30 !== 0 ||
      end % 30 !== 0 ||
      end <= start
    ) {
      return "Set-shift times must use valid 30-minute boundaries.";
    }
    const duration = end - start;
    if (shiftType === "short" && (duration < 180 || duration > 240)) {
      return "Short shifts must be between 3 and 4 hours.";
    }
    if (shiftType === "fixed" && (duration < 30 || duration > 480)) {
      return "Fixed shifts must be no longer than 8 hours.";
    }
    if (!fitsOpening(row.areaId, row.weekday, start, end, openings)) {
      return "Every set shift must fall inside that area's opening hours.";
    }
  }

  const rowsByDay = new Map<number, SetShiftInput[]>();
  for (const row of rows) {
    rowsByDay.set(row.weekday, [...(rowsByDay.get(row.weekday) ?? []), row]);
  }
  for (const dayRows of rowsByDay.values()) {
    const sorted = [...dayRows].sort(
      (a, b) => (clockMinutes(a.startTime) ?? 0) - (clockMinutes(b.startTime) ?? 0),
    );
    for (let index = 1; index < sorted.length; index += 1) {
      const previousEnd = clockMinutes(sorted[index - 1].endTime);
      const nextStart = clockMinutes(sorted[index].startTime);
      if (previousEnd !== null && nextStart !== null && nextStart < previousEnd) {
        return "Set shifts cannot overlap on the same day.";
      }
    }
  }
  return null;
}

export function validateUsualPatternRows(input: {
  rows: UsualPatternInput[];
  shiftType: "standard" | "fixed" | "short";
  contractType: "contracted" | "casual";
  isManager: boolean;
  approvedAreaIds: string[];
  openings: OpeningWindow[];
}): string | null {
  const { rows, shiftType, contractType, isManager, approvedAreaIds, openings } = input;
  if (rows.length > 0 && (shiftType !== "standard" || contractType !== "contracted")) {
    return "Usual patterns are only available for Standard contracted staff.";
  }
  if (isManager && rows.length > 0) {
    return "Managers do not have usual patterns in this phase.";
  }
  if (rows.length > 5) return "A usual pattern can contain at most five days.";

  const seenDays = new Set<number>();
  for (const row of rows) {
    if (!Number.isInteger(row.weekday) || row.weekday < 1 || row.weekday > 7) {
      return "Choose a day from Monday to Sunday.";
    }
    if (seenDays.has(row.weekday)) {
      return "A usual pattern can contain only one shift per day.";
    }
    seenDays.add(row.weekday);
    if (!approvedAreaIds.includes(row.areaId)) {
      return "Every usual-pattern area must be approved for this staff member.";
    }
    const start = clockMinutes(row.startTime);
    if (start === null || start % 60 !== 0) {
      return "Standard shifts must start on the hour.";
    }
    const earliest = 7 * 60;
    const latest = row.weekday === 7 ? 12 * 60 : 15 * 60;
    if (start < earliest || start > latest) {
      return row.weekday === 7
        ? "Sunday starts must be between 07:00 and 12:00."
        : "Monday to Saturday starts must be between 07:00 and 15:00.";
    }
    if (!fitsOpening(row.areaId, row.weekday, start, start + 480, openings)) {
      return "Every usual shift must fit inside that area's opening hours.";
    }
  }

  for (let weekday = 1; weekday <= 7; weekday += 1) {
    const current = rows.find((row) => row.weekday === weekday);
    const nextDay = weekday === 7 ? 1 : weekday + 1;
    const next = rows.find((row) => row.weekday === nextDay);
    if (!current || !next) continue;
    const currentEnd = (clockMinutes(current.startTime) ?? 0) + 480;
    const nextStart =
      (clockMinutes(next.startTime) ?? 0) + (weekday === 7 ? 1440 : 0);
    if (nextStart - currentEnd < 660) {
      return "Consecutive work days must have at least 11 hours of rest.";
    }
  }
  return null;
}

export function minutesBetween(startTime: string, endTime: string): number {
  const start = clockMinutes(startTime);
  const end = clockMinutes(endTime);
  return start === null || end === null ? 0 : Math.max(0, end - start);
}
