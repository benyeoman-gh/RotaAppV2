import assert from "node:assert/strict";
import test from "node:test";
import {
  validateSetShiftRows,
  validateUsualPatternRows,
  type OpeningWindow,
} from "./staff-scheduling";

const openings: OpeningWindow[] = [
  ...Array.from({ length: 7 }, (_, index) => ({
    areaId: "restaurant",
    weekday: index + 1,
    opensAt: "07:00",
    closesAt: index === 6 ? "20:00" : "23:00",
    closed: false,
  })),
];

test("accepts half-hour Fixed shifts and the requested five-hour example", () => {
  const result = validateSetShiftRows({
    shiftType: "fixed",
    approvedAreaIds: ["restaurant"],
    openings,
    rows: [
      { weekday: 1, startTime: "08:00", endTime: "13:00", areaId: "restaurant" },
      { weekday: 3, startTime: "08:30", endTime: "13:00", areaId: "restaurant" },
    ],
  });
  assert.equal(result, null);
});

test("rejects a five-hour Short shift and overlapping rows", () => {
  const base = {
    shiftType: "short" as const,
    approvedAreaIds: ["restaurant"],
    openings,
  };
  assert.match(
    validateSetShiftRows({
      ...base,
      rows: [{ weekday: 6, startTime: "12:00", endTime: "17:00", areaId: "restaurant" }],
    }) ?? "",
    /between 3 and 4 hours/,
  );
  assert.match(
    validateSetShiftRows({
      ...base,
      rows: [
        { weekday: 6, startTime: "12:00", endTime: "15:00", areaId: "restaurant" },
        { weekday: 6, startTime: "14:30", endTime: "17:30", areaId: "restaurant" },
      ],
    }) ?? "",
    /cannot overlap/,
  );
});

test("rejects a set shift outside opening hours or an unapproved area", () => {
  const base = {
    shiftType: "fixed" as const,
    approvedAreaIds: ["restaurant"],
    openings,
  };
  assert.match(
    validateSetShiftRows({
      ...base,
      rows: [{ weekday: 1, startTime: "06:30", endTime: "11:00", areaId: "restaurant" }],
    }) ?? "",
    /opening hours/,
  );
  assert.match(
    validateSetShiftRows({
      ...base,
      rows: [{ weekday: 1, startTime: "08:00", endTime: "12:00", areaId: "bar" }],
    }) ?? "",
    /approved/,
  );
});

test("accepts the requested Standard 09:00 pattern and rejects 16:00 starts", () => {
  const base = {
    shiftType: "standard" as const,
    contractType: "contracted" as const,
    isManager: false,
    approvedAreaIds: ["restaurant"],
    openings,
  };
  assert.equal(
    validateUsualPatternRows({
      ...base,
      rows: [{ weekday: 2, startTime: "09:00", areaId: "restaurant" }],
    }),
    null,
  );
  assert.match(
    validateUsualPatternRows({
      ...base,
      rows: [{ weekday: 2, startTime: "16:00", areaId: "restaurant" }],
    }) ?? "",
    /between 07:00 and 15:00/,
  );
});

test("accepts a Monday-to-Friday pattern starting at 07:00", () => {
  const result = validateUsualPatternRows({
    shiftType: "standard",
    contractType: "contracted",
    isManager: false,
    approvedAreaIds: ["restaurant"],
    openings,
    rows: [1, 2, 3, 4, 5].map((weekday) => ({
      weekday,
      startTime: "07:00",
      areaId: "restaurant",
    })),
  });
  assert.equal(result, null);
});

test("accepts exactly 11 hours of rest from Monday to Tuesday", () => {
  const result = validateUsualPatternRows({
    shiftType: "standard",
    contractType: "contracted",
    isManager: false,
    approvedAreaIds: ["restaurant"],
    openings,
    rows: [
      { weekday: 1, startTime: "15:00", areaId: "restaurant" },
      { weekday: 2, startTime: "10:00", areaId: "restaurant" },
    ],
  });
  assert.equal(result, null);
});

test("rejects only 10 hours of rest from Monday to Tuesday", () => {
  const result = validateUsualPatternRows({
    shiftType: "standard",
    contractType: "contracted",
    isManager: false,
    approvedAreaIds: ["restaurant"],
    openings,
    rows: [
      { weekday: 1, startTime: "15:00", areaId: "restaurant" },
      { weekday: 2, startTime: "09:00", areaId: "restaurant" },
    ],
  });
  assert.match(result ?? "", /11 hours/);
});

test("rejects a sixth pattern day and less than 11 hours of rest", () => {
  const base = {
    shiftType: "standard" as const,
    contractType: "contracted" as const,
    isManager: false,
    approvedAreaIds: ["restaurant"],
    openings,
  };
  assert.match(
    validateUsualPatternRows({
      ...base,
      rows: [1, 2, 3, 4, 5, 6].map((weekday) => ({
        weekday,
        startTime: "07:00",
        areaId: "restaurant",
      })),
    }) ?? "",
    /at most five days/,
  );
  assert.match(
    validateUsualPatternRows({
      ...base,
      rows: [
        { weekday: 1, startTime: "15:00", areaId: "restaurant" },
        { weekday: 2, startTime: "07:00", areaId: "restaurant" },
      ],
    }) ?? "",
    /11 hours/,
  );
});

test("checks the Sunday-to-Monday rest interval", () => {
  const result = validateUsualPatternRows({
    shiftType: "standard",
    contractType: "contracted",
    isManager: false,
    approvedAreaIds: ["restaurant"],
    openings,
    rows: [
      { weekday: 7, startTime: "12:00", areaId: "restaurant" },
      { weekday: 1, startTime: "07:00", areaId: "restaurant" },
    ],
  });
  assert.equal(result, null);
});
