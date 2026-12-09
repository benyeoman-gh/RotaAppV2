import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import {
  check,
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";
import { areasTable } from "./club";
import { usersTable } from "./auth";
import { z } from "zod/v4";

export const usualPatternsTable = pgTable(
  "usual_patterns",
  {
    id: varchar("id", { length: 80 })
      .primaryKey()
      .default(sql`gen_random_uuid()::text`),
    userId: varchar("user_id", { length: 80 })
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    startTime: varchar("start_time", { length: 5 }).notNull(),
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
    uniqueIndex("usual_patterns_user_weekday_unique").on(
      table.userId,
      table.weekday,
    ),
    check(
      "usual_patterns_weekday_range",
      sql`${table.weekday} between 1 and 7`,
    ),
    check(
      "usual_patterns_time_format",
      sql`${table.startTime} ~ '^([01][0-9]|2[0-3]):00$'`,
    ),
  ],
);

export type UsualPattern = typeof usualPatternsTable.$inferSelect;
export type InsertUsualPattern = typeof usualPatternsTable.$inferInsert;
export const insertUsualPatternSchema = createInsertSchema(
  usualPatternsTable,
).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUsualPatternInput = z.infer<typeof insertUsualPatternSchema>;
