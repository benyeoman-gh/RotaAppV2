import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { usersTable } from "./auth";

export const areasTable = pgTable("areas", {
  id: varchar("id", { length: 80 })
    .primaryKey()
    .default(sql`gen_random_uuid()::text`),
  name: varchar("name", { length: 120 }).notNull().unique(),
  retired: boolean("retired").notNull().default(false),
});

export const openingHoursTable = pgTable(
  "opening_hours",
  {
    id: varchar("id", { length: 80 })
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    areaId: varchar("area_id", { length: 80 })
      .notNull()
      .references(() => areasTable.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    opensAt: varchar("opens_at", { length: 5 }).notNull(),
    closesAt: varchar("closes_at", { length: 5 }).notNull(),
    closed: boolean("closed").notNull().default(false),
  },
  (table) => [
    uniqueIndex("opening_hours_area_weekday_unique").on(
      table.areaId,
      table.weekday,
    ),
  ],
);

export const settingsTable = pgTable("settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const coverageDemandDefaultTable = pgTable(
  "coverage_demand_default",
  {
    areaId: varchar("area_id", { length: 80 })
      .notNull()
      .references(() => areasTable.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    hour: integer("hour").notNull(),
    peopleNeeded: integer("people_needed").notNull().default(0),
  },
  (table) => [
    primaryKey({
      name: "coverage_demand_default_pk",
      columns: [table.areaId, table.weekday, table.hour],
    }),
    check(
      "coverage_demand_default_weekday_check",
      sql`${table.weekday} BETWEEN 1 AND 7`,
    ),
    check(
      "coverage_demand_default_hour_check",
      sql`${table.hour} BETWEEN 0 AND 23`,
    ),
    check(
      "coverage_demand_default_people_check",
      sql`${table.peopleNeeded} >= 0`,
    ),
  ],
);

export const coverageDemandOverrideTable = pgTable(
  "coverage_demand_override",
  {
    areaId: varchar("area_id", { length: 80 })
      .notNull()
      .references(() => areasTable.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    hour: integer("hour").notNull(),
    peopleNeeded: integer("people_needed").notNull().default(0),
  },
  (table) => [
    primaryKey({
      name: "coverage_demand_override_pk",
      columns: [table.areaId, table.date, table.hour],
    }),
    check(
      "coverage_demand_override_hour_check",
      sql`${table.hour} BETWEEN 0 AND 23`,
    ),
    check(
      "coverage_demand_override_people_check",
      sql`${table.peopleNeeded} >= 0`,
    ),
  ],
);

export const rotaWeeksTable = pgTable(
  "rota_weeks",
  {
    id: varchar("id", { length: 80 })
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    weekStartDate: date("week_start_date", { mode: "string" })
      .notNull()
      .unique(),
    status: varchar("status", { length: 16 }).notNull().default("draft"),
    assignmentBuiltAt: timestamp("assignment_built_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "rota_weeks_status_check",
      sql`${table.status} IN ('draft', 'published')`,
    ),
  ],
);

export const shiftSlotsTable = pgTable(
  "shift_slots",
  {
    id: varchar("id", { length: 80 })
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    rotaWeekId: varchar("rota_week_id", { length: 80 })
      .notNull()
      .references(() => rotaWeeksTable.id, { onDelete: "cascade" }),
    areaId: varchar("area_id", { length: 80 })
      .notNull()
      .references(() => areasTable.id, { onDelete: "restrict" }),
    date: date("date", { mode: "string" }).notNull(),
    startTime: varchar("start_time", { length: 5 }).notNull(),
    endTime: varchar("end_time", { length: 5 }).notNull(),
    source: varchar("source", { length: 16 }).notNull().default("engine"),
    assignedUserId: varchar("assigned_user_id", { length: 80 }).references(
      () => usersTable.id,
      { onDelete: "set null" },
    ),
    status: varchar("status", { length: 16 }).notNull().default("unfilled"),
    reason: varchar("reason", { length: 500 }),
    assignmentReason: varchar("assignment_reason", { length: 40 }),
  },
  (table) => [
    index("shift_slots_week_date_area_idx").on(
      table.rotaWeekId,
      table.date,
      table.areaId,
    ),
    check(
      "shift_slots_source_check",
      sql`${table.source} IN ('engine', 'manual', 'custom', 'surplus')`,
    ),
    check(
      "shift_slots_status_check",
      sql`${table.status} IN ('unfilled', 'assigned', 'published')`,
    ),
    check(
      "shift_slots_time_order_check",
      sql`${table.startTime} < ${table.endTime}`,
    ),
  ],
);
