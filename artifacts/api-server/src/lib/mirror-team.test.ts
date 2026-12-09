import assert from "node:assert/strict";
import { test } from "node:test";
import { parseMirrorTeamCsv } from "./mirror-team";

const headers =
  "full_name,email,role,contract_type,contracted_hours,home_team,approved_areas,shift_type,usual_pattern,set_shifts,under_18,overtime_entitled,postcode,phone";

test("parses quoted CSV fields and maps mirror-team values", () => {
  const csv = [
    headers,
    '"Oliver ""Ollie"" Ashworth",oliver@phylliscourt.test,Manager,Contracted,40,Restaurant,Restaurant;Management,Standard,,,No,Yes,RG9 1AA,07700 900200',
    "Millie Ainsworth,millie@phylliscourt.test,Staff,Contracted,4,Restaurant,Restaurant,Short shifts,,Sun 12:00-16:00 Restaurant,No,Yes,RG4 7AA,07700 900224",
    ...Array.from(
      { length: 40 },
      (_, index) =>
        `Casual Person ${index + 1},casual${index + 1}@phylliscourt.test,Staff,Casual,,Restaurant,Restaurant,Standard,,,No,No,RG9 1AA,07700 900300`,
    ),
  ].join("\r\n");
  const people = parseMirrorTeamCsv(csv);

  assert.equal(people.length, 42);
  assert.equal(people[0].fullName, 'Oliver "Ollie" Ashworth');
  assert.deepEqual(people[1].setShifts, [
    {
      weekday: 7,
      startTime: "12:00",
      endTime: "16:00",
      areaName: "Restaurant",
    },
  ]);
  assert.equal(people[2].contractedHoursPerWeek, null);
});

test("reports malformed schedule entries with the affected person", () => {
  const row =
    "Test Person,test@phylliscourt.test,Staff,Contracted,40,Restaurant,Restaurant,Standard,Mon morning Restaurant,,No,Yes,RG9 1AA,07700 900200";
  const csv = [headers, ...Array.from({ length: 41 }, () => row), row.replace("test@", "other@")].join("\n");

  assert.throws(
    () => parseMirrorTeamCsv(csv),
    /Test Person \(test@phylliscourt\.test\): invalid usual_pattern entry/,
  );
});
