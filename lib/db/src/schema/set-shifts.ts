import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import {
  check,
  index,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { areasTable } from "./club";
import { usersTable } from "./auth";

export const setShiftsTable = pgTable(
  "set_shifts",
  {
    id: varchar("id", { length: 80 })
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    userId: varchar("user_id", { length: 80 })
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    startTime: varchar("start_time", { length: 5 }).notNull(),
    endTime: varchar("end_time", { length: 5 }).notNull(),
    areaId: varchar("area_id", { length: 80 })
      .notNull()
      .references(() => areasTable.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("set_shifts_user_weekday_idx").on(table.userId, table.weekday),
    uniqueIndex("set_shifts_user_day_time_area_unique").on(
      table.userId,
      table.weekday,
      table.startTime,
      table.endTime,
      table.areaId,
    ),
    check(
      "set_shifts_weekday_range",
      sql`${table.weekday} between 1 and 7`,
    ),
    check(
      "set_shifts_time_format",
      sql`${table.startTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' and ${table.endTime} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`,
    ),
    check("set_shifts_positive_duration", sql`${table.endTime} > ${table.startTime}`),
  ],
);

export type SetShift = typeof setShiftsTable.$inferSelect;
export type InsertSetShift = typeof setShiftsTable.$inferInsert;
export const insertSetShiftSchema = createInsertSchema(setShiftsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertSetShiftInput = z.infer<typeof insertSetShiftSchema>;
