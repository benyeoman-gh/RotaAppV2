export type MirrorRole = "Manager" | "Supervisor" | "Staff";
export type MirrorContractType = "contracted" | "casual";
export type MirrorShiftType = "standard" | "fixed" | "short";

export interface MirrorScheduleAreaRow {
  weekday: number;
  startTime: string;
  areaName: string;
}

export interface MirrorSetShiftAreaRow extends MirrorScheduleAreaRow {
  endTime: string;
}

export interface MirrorTeamPerson {
  fullName: string;
  email: string;
  role: MirrorRole;
  contractType: MirrorContractType;
  contractedHoursPerWeek: number | null;
  homeArea: string;
  approvedAreas: string[];
  shiftType: MirrorShiftType;
  usualPatterns: MirrorScheduleAreaRow[];
  setShifts: MirrorSetShiftAreaRow[];
  under18: boolean;
  overtimeEntitled: boolean;
  postcode: string;
  phone: string;
}

const expectedHeaders = [
  "full_name",
  "email",
  "role",
  "contract_type",
  "contracted_hours",
  "home_team",
  "approved_areas",
  "shift_type",
  "usual_pattern",
  "set_shifts",
  "under_18",
  "overtime_entitled",
  "postcode",
  "phone",
];

const weekdays: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

function parseCsvRecords(csvText: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < csvText.length; index += 1) {
    const character = csvText[index];
    if (quoted) {
      if (character === '"') {
        if (csvText[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      record.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      record.push(field);
      records.push(record);
      record = [];
      field = "";
      if (character === "\r" && csvText[index + 1] === "\n") index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) throw new Error("CSV contains an unterminated quoted field.");
  if (field.length > 0 || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records;
}

function required(value: string, field: string, rowNumber: number): string {
  const trimmed = value.trim();
  if (!trimmed) throw new Error(`CSV row ${rowNumber}: ${field} is required.`);
  return trimmed;
}

function parseBoolean(value: string, field: string, rowNumber: number): boolean {
  if (value.trim() === "Yes") return true;
  if (value.trim() === "No") return false;
  throw new Error(`CSV row ${rowNumber}: ${field} must be Yes or No.`);
}

function parseWeekday(value: string, field: string, person: string): number {
  const weekday = weekdays[value];
  if (!weekday) {
    throw new Error(`${person}: ${field} has an invalid weekday "${value}".`);
  }
  return weekday;
}

function parseUsualPatterns(value: string, person: string): MirrorScheduleAreaRow[] {
  if (!value.trim()) return [];
  return value.split("|").map((part) => {
    const match = /^([A-Z][a-z]{2})\s+(\d{2}:\d{2})\s+(.+)$/.exec(part.trim());
    if (!match) {
      throw new Error(`${person}: invalid usual_pattern entry "${part}".`);
    }
    return {
      weekday: parseWeekday(match[1], "usual_pattern", person),
      startTime: match[2],
      areaName: match[3].trim(),
    };
  });
}

function parseSetShifts(value: string, person: string): MirrorSetShiftAreaRow[] {
  if (!value.trim()) return [];
  return value.split("|").map((part) => {
    const match =
      /^([A-Z][a-z]{2})\s+(\d{2}:\d{2})-(\d{2}:\d{2})\s+(.+)$/.exec(part.trim());
    if (!match) {
      throw new Error(`${person}: invalid set_shifts entry "${part}".`);
    }
    return {
      weekday: parseWeekday(match[1], "set_shifts", person),
      startTime: match[2],
      endTime: match[3],
      areaName: match[4].trim(),
    };
  });
}

export function parseMirrorTeamCsv(csvText: string): MirrorTeamPerson[] {
  const records = parseCsvRecords(csvText.replace(/^\uFEFF/, ""));
  const [headers, ...dataRows] = records;
  if (!headers || JSON.stringify(headers) !== JSON.stringify(expectedHeaders)) {
    throw new Error("Mirror-team CSV headers do not match the required columns.");
  }
  if (dataRows.some((row) => row.length !== expectedHeaders.length)) {
    throw new Error("Mirror-team CSV contains a row with the wrong number of columns.");
  }

  const emailSet = new Set<string>();
  const people = dataRows.map((values, index): MirrorTeamPerson => {
    const rowNumber = index + 2;
    const row = Object.fromEntries(
      expectedHeaders.map((header, column) => [header, values[column]]),
    );
    const fullName = required(row.full_name, "full_name", rowNumber);
    const email = required(row.email, "email", rowNumber).toLowerCase();
    const person = `${fullName} (${email})`;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw new Error(`${person}: email is invalid.`);
    }
    if (emailSet.has(email)) throw new Error(`${person}: email is duplicated.`);
    emailSet.add(email);

    const role = row.role.trim();
    if (!["Manager", "Supervisor", "Staff"].includes(role)) {
      throw new Error(`${person}: unsupported role "${role}".`);
    }
    const contractLabel = row.contract_type.trim();
    if (contractLabel !== "Contracted" && contractLabel !== "Casual") {
      throw new Error(`${person}: unsupported contract_type "${contractLabel}".`);
    }
    const contractType: MirrorContractType =
      contractLabel === "Casual" ? "casual" : "contracted";
    const hoursValue = row.contracted_hours.trim();
    const contractedHoursPerWeek =
      contractType === "casual"
        ? null
        : Number(hoursValue);
    if (
      (contractType === "casual" && hoursValue !== "") ||
      (contractType === "contracted" &&
        (!hoursValue || !Number.isFinite(contractedHoursPerWeek) ||
          Number(contractedHoursPerWeek) <= 0))
    ) {
      throw new Error(
        `${person}: contracted_hours must be blank for casuals and positive for contracted staff.`,
      );
    }

    const homeArea = required(row.home_team, "home_team", rowNumber);
    if (homeArea !== "Restaurant" && homeArea !== "Bar") {
      throw new Error(`${person}: home_team must be Restaurant or Bar.`);
    }
    const approvedAreas = required(
      row.approved_areas,
      "approved_areas",
      rowNumber,
    )
      .split(";")
      .map((area) => area.trim())
      .filter(Boolean);
    if (new Set(approvedAreas).size !== approvedAreas.length) {
      throw new Error(`${person}: approved_areas contains a duplicate area.`);
    }
    if (!approvedAreas.includes(homeArea)) {
      throw new Error(`${person}: home_team must also appear in approved_areas.`);
    }

    const shiftLabel = row.shift_type.trim();
    const shiftTypes: Record<string, MirrorShiftType> = {
      Standard: "standard",
      "Fixed shifts": "fixed",
      "Short shifts": "short",
    };
    const shiftType = shiftTypes[shiftLabel];
    if (!shiftType) throw new Error(`${person}: unsupported shift_type "${shiftLabel}".`);

    return {
      fullName,
      email,
      role: role as MirrorRole,
      contractType,
      contractedHoursPerWeek:
        contractedHoursPerWeek === null ? null : Number(contractedHoursPerWeek),
      homeArea,
      approvedAreas,
      shiftType,
      usualPatterns: parseUsualPatterns(row.usual_pattern, person),
      setShifts: parseSetShifts(row.set_shifts, person),
      under18: parseBoolean(row.under_18, "under_18", rowNumber),
      overtimeEntitled: parseBoolean(
        row.overtime_entitled,
        "overtime_entitled",
        rowNumber,
      ),
      postcode: required(row.postcode, "postcode", rowNumber),
      phone: required(row.phone, "phone", rowNumber),
    };
  });

  if (people.length !== 42) {
    throw new Error(`Mirror-team CSV must contain 42 people; found ${people.length}.`);
  }
  return people;
}
