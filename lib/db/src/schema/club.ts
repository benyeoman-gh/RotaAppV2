import { sql } from "drizzle-orm";
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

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
