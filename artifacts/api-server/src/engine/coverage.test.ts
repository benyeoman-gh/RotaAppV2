import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateCoverage } from "./coverage";

function demandForRange(
  startHour: number,
  endHour: number,
  groups: Array<{ start: number; end: number; demand: number }>,
) {
  return Array.from({ length: endHour - startHour }, (_, offset) => {
    const hour = startHour + offset;
    const group = groups.find((row) => hour >= row.start && hour < row.end);
    return { hour, peopleNeeded: group?.demand ?? 0 };
  });
}

describe("calculateCoverage", () => {
  it("creates the five required shifts for the worked example", () => {
    const result = calculateCoverage({
      opensAt: "07:00",
      closesAt: "23:00",
      shiftLengthHours: 8,
      demand: demandForRange(7, 23, [
        { start: 7, end: 9, demand: 1 },
        { start: 9, end: 11, demand: 2 },
        { start: 11, end: 12, demand: 3 },
        { start: 12, end: 16, demand: 4 },
        { start: 16, end: 23, demand: 1 },
      ]),
    });

    assert.deepEqual(
      result.slots.map((slot) => slot.startTime),
      ["07:00", "09:00", "11:00", "12:00", "15:00"],
    );
    assert.equal(result.slots.length, 5);
    assert.equal(result.neededHours, 32);
    assert.equal(result.rosteredHours, 40);
    assert.equal(result.efficiencyPercent, 80);
  });

  it("caps Sunday shifts at the latest valid start", () => {
    const result = calculateCoverage({
      opensAt: "07:00",
      closesAt: "20:00",
      shiftLengthHours: 8,
      demand: demandForRange(7, 20, [
        { start: 19, end: 20, demand: 1 },
      ]),
    });

    assert.deepEqual(result.slots, [{ startTime: "12:00", endTime: "20:00" }]);
  });

  it("counts fixed custom cover before adding engine slots", () => {
    const result = calculateCoverage({
      opensAt: "07:00",
      closesAt: "23:00",
      shiftLengthHours: 8,
      demand: demandForRange(7, 23, [
        { start: 7, end: 13, demand: 1 },
      ]),
      fixedCover: [{ startTime: "07:00", endTime: "13:00" }],
    });

    assert.equal(result.slots.length, 0);
    assert.equal(result.rosteredHours, 6);
    assert.ok(result.hours.slice(0, 6).every((hour) => hour.covered === 1));
    assert.ok(result.hours.slice(0, 6).every((hour) => hour.status === "ok"));
  });

  it("rejects opening times that cannot align to hourly demand rows", () => {
    assert.throws(
      () =>
        calculateCoverage({
          opensAt: "07:30",
          closesAt: "23:00",
          shiftLengthHours: 8,
          demand: [],
        }),
      /whole-hour boundary/,
    );
  });
});
