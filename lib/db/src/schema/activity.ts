import { jsonb, pgTable, serial, timestamp, varchar } from "drizzle-orm/pg-core";
import { usersTable } from "./auth";

export const activityLogTable = pgTable("activity_log", {
  id: serial("id").primaryKey(),
  actorId: varchar("actor_id", { length: 80 }).references(() => usersTable.id, {
    onDelete: "set null",
  }),
  action: varchar("action", { length: 160 }).notNull(),
  recordType: varchar("record_type", { length: 100 }).notNull(),
  recordId: varchar("record_id", { length: 100 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  beforeDetails: jsonb("before_details").$type<unknown>(),
  afterDetails: jsonb("after_details").$type<unknown>(),
});
