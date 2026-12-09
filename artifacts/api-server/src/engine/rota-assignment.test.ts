import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  assignRotaSlots,
  type RotaAssignmentInput,
  type RotaAssignmentSlot,
  type RotaAssignmentStaff,
} from "./rota-assignment";

const monday = "2026-12-14";

function staff(
  input: Partial<RotaAssignmentStaff> &
    Pick<RotaAssignmentStaff, "userId" | "fullName">,
): RotaAssignmentStaff {
  return {
    roles: ["Staff"],
    contractType: "contracted",
    contractedHoursPerWeek: 40,
    shiftType: "standard",
    approvedAreaIds: ["restaurant"],
    usualPatterns: [],
    setShifts: [],
    ...input,
  };
}

function slot(
  input: Partial<RotaAssignmentSlot> &
    Pick<RotaAssignmentSlot, "id" | "areaId" | "date" | "startTime">,
): RotaAssignmentSlot {
  const weekday = new Date(`${input.date}T00:00:00.000Z`).getUTCDay() || 7;
  const startHour = Number(input.startTime.slice(0, 2));
  return {
    areaName: "Restaurant",
    weekday,
    endTime: `${String(startHour + 8).padStart(2, "0")}:00`,
    source: "engine",
    reason: null,
    assignedUserId: null,
    assignmentReason: null,
    ...input,
  };
}

function opening(
  weekday: number,
  areaId = "restaurant",
  areaName = "Restaurant",
): RotaAssignmentInput["openings"][number] {
  const day = new Date(`${monday}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() + weekday - 1);
  return {
    areaId,
    areaName,
    weekday,
    date: day.toISOString().slice(0, 10),
    opensAt: "07:00",
    closesAt: weekday === 7 ? "20:00" : "23:00",
    closed: false,
  };
}

function input(
  overrides: Partial<RotaAssignmentInput> = {},
): RotaAssignmentInput {
  return {
    slots: [],
    staff: [],
    demand: [],
    openings: [1, 2, 3, 4, 5, 6, 7].map((weekday) => opening(weekday)),
    neighboringCommitments: [],
    standardShiftHours: 8,
    ...overrides,
  };
}

describe("assignRotaSlots", () => {
  it("assigns fixed and short shifts only to their set-shift owners", () => {
    const owner = staff({
      userId: "fixed",
      fullName: "Fixed staff",
      shiftType: "fixed",
      contractedHoursPerWeek: 20,
      setShifts: [
        {
          id: "set-1",
          weekday: 1,
          startTime: "08:00",
          endTime: "13:00",
          areaId: "restaurant",
        },
      ],
    });
    const impostor = staff({
      userId: "standard",
      fullName: "Standard staff",
      usualPatterns: [
        { weekday: 1, startTime: "08:00", areaId: "restaurant" },
      ],
    });
    const result = assignRotaSlots(
      input({
        staff: [owner, impostor],
        slots: [
          slot({
            id: "set-slot",
            areaId: "restaurant",
            date: monday,
            startTime: "08:00",
            endTime: "13:00",
            weekday: 1,
            source: "custom",
            reason: "set_shift:set-1",
          }),
          slot({
            id: "engine-slot",
            areaId: "restaurant",
            date: monday,
            startTime: "08:00",
            weekday: 1,
          }),
        ],
      }),
    );

    assert.equal(result.slots[0].assignedUserId, "fixed");
    assert.equal(result.slots[0].assignmentReason, "set_shift");
    assert.notEqual(result.slots[1].assignedUserId, "fixed");
  });

  it("never assigns Managers or Casuals", () => {
    const manager = staff({
      userId: "manager",
      fullName: "Manager",
      roles: ["Manager", "Staff"],
      usualPatterns: [
        { weekday: 1, startTime: "08:00", areaId: "restaurant" },
      ],
    });
    const casual = staff({
      userId: "casual",
      fullName: "Casual",
      contractType: "casual",
      usualPatterns: [
        { weekday: 1, startTime: "08:00", areaId: "restaurant" },
      ],
    });
    const result = assignRotaSlots(
      input({
        staff: [manager, casual],
        slots: [
          slot({
            id: "slot-1",
            areaId: "restaurant",
            date: monday,
            startTime: "08:00",
            weekday: 1,
          }),
        ],
      }),
    );
    assert.equal(result.slots[0].assignedUserId, null);
  });

  it("assigns a supervisor before a usual-pattern staff member", () => {
    const supervisor = staff({
      userId: "supervisor",
      fullName: "Supervisor",
      roles: ["Supervisor", "Staff"],
    });
    const usual = staff({
      userId: "usual",
      fullName: "Usual pattern",
      usualPatterns: [
        { weekday: 1, startTime: "08:00", areaId: "restaurant" },
      ],
    });
    const result = assignRotaSlots(
      input({
        staff: [usual, supervisor],
        slots: [
          slot({
            id: "slot-1",
            areaId: "restaurant",
            date: monday,
            startTime: "08:00",
            weekday: 1,
          }),
        ],
      }),
    );
    assert.equal(result.slots[0].assignedUserId, "supervisor");
    assert.equal(result.slots[0].assignmentReason, "supervisor_cover");
  });

  it("matches the nearest available start for an approved usual pattern", () => {
    const person = staff({
      userId: "person",
      fullName: "Patterned staff",
      usualPatterns: [
        { weekday: 1, startTime: "09:00", areaId: "restaurant" },
      ],
    });
    const result = assignRotaSlots(
      input({
        staff: [person],
        slots: [
          slot({
            id: "slot-1",
            areaId: "restaurant",
            date: monday,
            startTime: "10:00",
            weekday: 1,
          }),
        ],
      }),
    );
    assert.equal(result.slots[0].assignedUserId, "person");
    assert.equal(result.slots[0].assignmentReason, "usual_pattern");
  });

  it("fills the busiest remaining demand slot as a contract top-up", () => {
    const topUp = staff({
      userId: "top-up",
      fullName: "Top-up staff",
      contractedHoursPerWeek: 8,
      approvedAreaIds: ["restaurant", "bar"],
    });
    const result = assignRotaSlots(
      input({
        staff: [topUp],
        slots: [
          slot({
            id: "quiet",
            areaId: "restaurant",
            date: monday,
            startTime: "07:00",
            weekday: 1,
          }),
          slot({
            id: "busy",
            areaId: "bar",
            areaName: "Bar",
            date: monday,
            startTime: "10:00",
            weekday: 1,
          }),
        ],
        demand: [
          ...Array.from({ length: 8 }, (_, hour) => ({
            areaId: "restaurant",
            date: monday,
            hour: 7 + hour,
            peopleNeeded: 1,
          })),
          ...Array.from({ length: 8 }, (_, hour) => ({
            areaId: "bar",
            date: monday,
            hour: 10 + hour,
            peopleNeeded: 4,
          })),
        ],
        openings: [],
      }),
    );
    assert.equal(result.slots.find((row) => row.id === "busy")?.assignedUserId, "top-up");
    assert.equal(
      result.slots.find((row) => row.id === "busy")?.assignmentReason,
      "contract_top_up",
    );
    assert.equal(result.slots.find((row) => row.id === "quiet")?.assignedUserId, null);
  });

  it("creates a labelled surplus contract shift when demand has no slot", () => {
    const person = staff({
      userId: "surplus",
      fullName: "Surplus staff",
      contractedHoursPerWeek: 8,
      usualPatterns: [
        { weekday: 1, startTime: "08:00", areaId: "restaurant" },
      ],
    });
    const result = assignRotaSlots(
      input({
        staff: [person],
        openings: [opening(1)],
      }),
    );
    const surplus = result.slots.find((row) => row.source === "surplus");
    assert.ok(surplus);
    assert.equal(surplus.assignedUserId, "surplus");
    assert.equal(surplus.assignmentReason, "surplus_contract");
    assert.equal(result.surplusCount, 1);
  });

  it("blocks assignments that breach rest, day, hour, or area limits", () => {
    const person = staff({
      userId: "person",
      fullName: "Restricted staff",
      contractedHoursPerWeek: 40,
      approvedAreaIds: ["restaurant"],
    });
    const result = assignRotaSlots(
      input({
        staff: [person],
        openings: [],
        neighboringCommitments: [
          {
            userId: "person",
            date: "2026-12-13",
            startTime: "15:00",
            endTime: "23:00",
          },
        ],
        slots: [
          slot({
            id: "rest",
            areaId: "restaurant",
            date: monday,
            startTime: "07:00",
            weekday: 1,
          }),
          slot({
            id: "unapproved",
            areaId: "bar",
            areaName: "Bar",
            date: monday,
            startTime: "10:00",
            weekday: 1,
          }),
        ],
      }),
    );
    assert.equal(result.slots[0].assignedUserId, null);
    assert.equal(result.slots[1].assignedUserId, null);
  });

  it("uses next-week commitments when checking Sunday rest", () => {
    const person = staff({
      userId: "person",
      fullName: "Boundary staff",
      contractedHoursPerWeek: 40,
    });
    const sunday = opening(7);
    const result = assignRotaSlots(
      input({
        staff: [person],
        openings: [],
        neighboringCommitments: [
          {
            userId: "person",
            date: "2026-12-21",
            startTime: "07:00",
            endTime: "15:00",
          },
        ],
        slots: [
          slot({
            id: "sunday",
            areaId: "restaurant",
            date: sunday.date,
            startTime: "15:00",
            endTime: "23:00",
            weekday: 7,
          }),
        ],
      }),
    );
    assert.equal(result.slots[0].assignedUserId, null);
  });

  it("uses elapsed Europe/London time across the spring clock change", () => {
    const person = staff({
      userId: "person",
      fullName: "Clock-change staff",
      contractedHoursPerWeek: 40,
    });
    const result = assignRotaSlots(
      input({
        staff: [person],
        openings: [],
        neighboringCommitments: [
          {
            userId: "person",
            date: "2027-03-27",
            startTime: "15:00",
            endTime: "23:00",
          },
        ],
        slots: [
          slot({
            id: "spring-sunday",
            areaId: "restaurant",
            date: "2027-03-28",
            startTime: "10:00",
            endTime: "18:00",
            weekday: 7,
          }),
        ],
      }),
    );
    assert.equal(result.slots[0].assignedUserId, null);
  });

  it("prevents sixth work days, hours over 40, and assignment without rest", () => {
    const person = staff({
      userId: "person",
      fullName: "Limit staff",
      contractedHoursPerWeek: 40,
      usualPatterns: [1, 2, 3, 4, 5].map((weekday) => ({
        weekday,
        startTime: "07:00",
        areaId: "restaurant",
      })),
    });
    const slots = [
      ...[1, 2, 3, 4, 5].map((weekday) =>
        slot({
          id: `day-${weekday}`,
          areaId: "restaurant",
          date: opening(weekday).date,
          startTime: "07:00",
          weekday,
        }),
      ),
      slot({
        id: "sixth-day",
        areaId: "restaurant",
        date: opening(6).date,
        startTime: "07:00",
        weekday: 6,
      }),
    ];
    const result = assignRotaSlots(
      input({
        staff: [person],
        slots,
        openings: [],
      }),
    );
    assert.equal(result.slots.filter((row) => row.assignedUserId === "person").length, 5);
    assert.equal(result.slots.find((row) => row.id === "sixth-day")?.assignedUserId, null);
  });

  it("enforces the 40-hour cap independently of the five-day limit", () => {
    const person = staff({
      userId: "person",
      fullName: "Forty-hour limit",
      contractedHoursPerWeek: 40,
      usualPatterns: [1, 2, 3, 4, 5].map((weekday) => ({
        weekday,
        startTime: "07:00",
        areaId: "restaurant",
      })),
    });
    const longInput = input({
      staff: [person],
      standardShiftHours: 10,
      openings: [],
      slots: [1, 2, 3, 4, 5].map((weekday) =>
        slot({
          id: `ten-hour-${weekday}`,
          areaId: "restaurant",
          date: opening(weekday).date,
          startTime: "07:00",
          endTime: "17:00",
          weekday,
        }),
      ),
    });
    const result = assignRotaSlots(longInput);
    assert.equal(
      result.slots.filter((row) => row.assignedUserId === "person").length,
      4,
    );
    assert.equal(
      result.slots.find((row) => row.id === "ten-hour-5")?.assignedUserId,
      null,
    );
  });

  it("assigns at most one shift to a person on each day", () => {
    const person = staff({
      userId: "person",
      fullName: "One shift per day",
      contractedHoursPerWeek: 40,
      usualPatterns: [
        { weekday: 1, startTime: "07:00", areaId: "restaurant" },
      ],
    });
    const result = assignRotaSlots(
      input({
        staff: [person],
        openings: [],
        slots: [
          slot({
            id: "first",
            areaId: "restaurant",
            date: monday,
            startTime: "07:00",
            weekday: 1,
          }),
          slot({
            id: "second",
            areaId: "restaurant",
            date: monday,
            startTime: "15:00",
            weekday: 1,
          }),
        ],
      }),
    );
    assert.equal(
      result.slots.filter((row) => row.assignedUserId === "person").length,
      1,
    );
  });

  it("counts preserved manual assignments toward weekly hours and rest", () => {
    const person = staff({
      userId: "person",
      fullName: "Manual assignment",
      contractedHoursPerWeek: 16,
      usualPatterns: [
        { weekday: 2, startTime: "07:00", areaId: "restaurant" },
      ],
    });
    const result = assignRotaSlots(
      input({
        staff: [person],
        openings: [],
        slots: [
          slot({
            id: "manual-monday",
            areaId: "restaurant",
            date: monday,
            startTime: "07:00",
            endTime: "15:00",
            weekday: 1,
            source: "manual",
            assignedUserId: "person",
          }),
          slot({
            id: "tuesday",
            areaId: "restaurant",
            date: opening(2).date,
            startTime: "07:00",
            endTime: "15:00",
            weekday: 2,
          }),
          slot({
            id: "wednesday",
            areaId: "restaurant",
            date: opening(3).date,
            startTime: "07:00",
            endTime: "15:00",
            weekday: 3,
          }),
        ],
      }),
    );
    assert.equal(result.slots.find((row) => row.id === "manual-monday")?.assignedUserId, "person");
    assert.equal(result.slots.find((row) => row.id === "tuesday")?.assignedUserId, "person");
    assert.equal(result.slots.find((row) => row.id === "wednesday")?.assignedUserId, null);
  });

  it("does not place a Fixed or Short staff member into a generated standard slot", () => {
    const person = staff({
      userId: "short",
      fullName: "Short-shift staff",
      shiftType: "short",
      setShifts: [
        {
          id: "short-1",
          weekday: 1,
          startTime: "12:00",
          endTime: "16:00",
          areaId: "restaurant",
        },
      ],
    });
    const result = assignRotaSlots(
      input({
        staff: [person],
        slots: [
          slot({
            id: "engine",
            areaId: "restaurant",
            date: monday,
            startTime: "12:00",
            weekday: 1,
          }),
        ],
      }),
    );
    assert.equal(result.slots[0].assignedUserId, null);
  });
});
