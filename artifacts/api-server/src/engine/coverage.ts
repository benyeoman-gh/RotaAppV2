export interface HourlyDemand {
  hour: number;
  peopleNeeded: number;
}

export interface FixedCoverShift {
  startTime: string;
  endTime: string;
}

export interface CoverageEngineInput {
  opensAt: string;
  closesAt: string;
  shiftLengthHours: number;
  demand: HourlyDemand[];
  fixedCover?: FixedCoverShift[];
}

export interface CoverageSlotPlan {
  startTime: string;
  endTime: string;
}

export interface CoverageHourResult {
  hour: number;
  startTime: string;
  endTime: string;
  demand: number;
  covered: number;
  short: number;
  extra: number;
  status: "short" | "extra" | "ok";
}

export interface CoverageEngineResult {
  slots: CoverageSlotPlan[];
  hours: CoverageHourResult[];
  neededHours: number;
  rosteredHours: number;
  efficiencyPercent: number;
}

export interface CoverageAnalysisInput
  extends Omit<CoverageEngineInput, "fixedCover"> {
  coverShifts: FixedCoverShift[];
}

function parseWholeHour(value: string, label: string): number {
  const match = /^([01]\d|2[0-3]):00$/.exec(value);
  if (!match) {
    throw new Error(`${label} must be on a whole-hour boundary.`);
  }
  return Number(match[1]) * 60;
}

function formatClock(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/**
 * Greedily fills the first uncovered demand hour with the latest valid start
 * that still covers that hour. Whole-hour operating times keep the hourly
 * demand buckets aligned with the venue's opening hours.
 */
export function calculateCoverage(
  input: CoverageEngineInput,
): CoverageEngineResult {
  const openMinutes = parseWholeHour(input.opensAt, "Opening time");
  const closeMinutes = parseWholeHour(input.closesAt, "Closing time");
  if (!Number.isInteger(input.shiftLengthHours) || input.shiftLengthHours < 1) {
    throw new Error("Shift length must be a positive whole number of hours.");
  }

  const shiftMinutes = input.shiftLengthHours * 60;
  const latestStart = closeMinutes - shiftMinutes;
  if (latestStart < openMinutes) {
    throw new Error("The shift length is longer than the opening hours.");
  }

  const openHour = openMinutes / 60;
  const closeHour = closeMinutes / 60;
  const demandByHour = new Map<number, number>();
  for (const row of input.demand) {
    if (
      !Number.isInteger(row.hour) ||
      row.hour < openHour ||
      row.hour >= closeHour ||
      !Number.isInteger(row.peopleNeeded) ||
      row.peopleNeeded < 0
    ) {
      throw new Error("Demand must be a non-negative whole number for each open hour.");
    }
    if (demandByHour.has(row.hour)) {
      throw new Error(`Demand contains a duplicate value for hour ${row.hour}.`);
    }
    demandByHour.set(row.hour, row.peopleNeeded);
  }

  const coverByHour = new Map<number, number>();
  for (let hour = openHour; hour < closeHour; hour += 1) {
    coverByHour.set(hour, 0);
  }

  let fixedCoverHours = 0;
  for (const shift of input.fixedCover ?? []) {
    const start = parseWholeHour(shift.startTime, "Custom shift start");
    const end = parseWholeHour(shift.endTime, "Custom shift end");
    if (end <= start) {
      throw new Error("Custom shift end must be after its start.");
    }
    fixedCoverHours += (end - start) / 60;
    for (let hour = openHour; hour < closeHour; hour += 1) {
      const hourStart = hour * 60;
      const hourEnd = hourStart + 60;
      if (start < hourEnd && end > hourStart) {
        coverByHour.set(hour, (coverByHour.get(hour) ?? 0) + 1);
      }
    }
  }

  const slots: CoverageSlotPlan[] = [];
  for (let hour = openHour; hour < closeHour; hour += 1) {
    const required = demandByHour.get(hour) ?? 0;
    while ((coverByHour.get(hour) ?? 0) < required) {
      const start = Math.min(hour * 60, latestStart);
      const end = start + shiftMinutes;
      if (start < openMinutes || end > closeMinutes) {
        throw new Error("A required shift cannot fit inside the opening hours.");
      }
      slots.push({ startTime: formatClock(start), endTime: formatClock(end) });
      for (let coveredHour = openHour; coveredHour < closeHour; coveredHour += 1) {
        const coveredStart = coveredHour * 60;
        const coveredEnd = coveredStart + 60;
        if (start < coveredEnd && end > coveredStart) {
          coverByHour.set(
            coveredHour,
            (coverByHour.get(coveredHour) ?? 0) + 1,
          );
        }
      }
    }
  }

  const hours: CoverageHourResult[] = [];
  let neededHours = 0;
  for (let hour = openHour; hour < closeHour; hour += 1) {
    const required = demandByHour.get(hour) ?? 0;
    const covered = coverByHour.get(hour) ?? 0;
    const short = Math.max(required - covered, 0);
    const extra = Math.max(covered - required, 0);
    neededHours += required;
    hours.push({
      hour,
      startTime: formatClock(hour * 60),
      endTime: formatClock((hour + 1) * 60),
      demand: required,
      covered,
      short,
      extra,
      status: short > 0 ? "short" : extra > 0 ? "extra" : "ok",
    });
  }

  const rosteredHours =
    slots.length * input.shiftLengthHours + fixedCoverHours;
  const efficiencyPercent =
    rosteredHours === 0
      ? 0
      : (neededHours / rosteredHours) * 100;

  return {
    slots,
    hours,
    neededHours,
    rosteredHours,
    efficiencyPercent: Math.round(efficiencyPercent * 10) / 10,
  };
}

/**
 * Scores an existing set of shifts without generating or changing any slots.
 */
export function analyzeCoverage(
  input: CoverageAnalysisInput,
): CoverageEngineResult {
  const coverOnly = calculateCoverage({
    ...input,
    demand: [],
    fixedCover: input.coverShifts,
  });
  const demandByHour = new Map(
    input.demand.map((row) => [row.hour, row.peopleNeeded]),
  );
  let neededHours = 0;
  const hours = coverOnly.hours.map((coveredHour) => {
    const demand = demandByHour.get(coveredHour.hour) ?? 0;
    const short = Math.max(demand - coveredHour.covered, 0);
    const extra = Math.max(coveredHour.covered - demand, 0);
    neededHours += demand;
    return {
      ...coveredHour,
      demand,
      short,
      extra,
      status: short > 0 ? "short" as const : extra > 0 ? "extra" as const : "ok" as const,
    };
  });
  const rosteredHours = coverOnly.rosteredHours;
  const efficiencyPercent =
    rosteredHours === 0
      ? 0
      : (neededHours / rosteredHours) * 100;

  return {
    slots: [],
    hours,
    neededHours,
    rosteredHours,
    efficiencyPercent: Math.round(efficiencyPercent * 10) / 10,
  };
}
