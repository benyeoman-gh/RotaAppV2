import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  numeric,
  pgTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { usersTable } from "./auth";
import { areasTable } from "./club";

export const staffProfilesTable = pgTable("staff_profiles", {
  userId: varchar("user_id", { length: 80 })
    .primaryKey()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  phone: varchar("phone", { length: 40 }),
  postcode: varchar("postcode", { length: 20 }).notNull(),
  address: varchar("address", { length: 500 }),
  emergencyContactName: varchar("emergency_contact_name", { length: 200 }),
  emergencyContactPhone: varchar("emergency_contact_phone", { length: 40 }),
  under18: boolean("under_18").notNull().default(false),
  contractType: varchar("contract_type", { length: 20 }).notNull(),
  contractedHoursPerWeek: numeric("contracted_hours_per_week", {
    precision: 5,
    scale: 2,
    mode: "number",
  }),
  overtimeEntitled: boolean("overtime_entitled").notNull().default(false),
  homeAreaId: varchar("home_area_id", { length: 80 }).references(
    () => areasTable.id,
    { onDelete: "set null" },
  ),
  shiftType: varchar("shift_type", { length: 20 }).notNull().default("standard"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}, (table) => [
  check(
    "staff_profiles_contract_type_check",
    sql`${table.contractType} in ('contracted', 'casual')`,
  ),
  check(
    "staff_profiles_shift_type_check",
    sql`${table.shiftType} in ('standard', 'fixed', 'short')`,
  ),
]);

export const staffAreaApprovalsTable = pgTable(
  "staff_area_approvals",
  {
    id: varchar("id", { length: 80 })
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    userId: varchar("user_id", { length: 80 })
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    areaId: varchar("area_id", { length: 80 })
      .notNull()
      .references(() => areasTable.id, { onDelete: "cascade" }),
    approvedAt: timestamp("approved_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("staff_area_approvals_user_area_unique").on(
      table.userId,
      table.areaId,
    ),
  ],
);
