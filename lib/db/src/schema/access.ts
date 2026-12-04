import { primaryKey, pgTable, text, varchar } from "drizzle-orm/pg-core";
import { usersTable } from "./auth";

export const rolesTable = pgTable("roles", {
  id: varchar("id", { length: 80 }).primaryKey(),
  name: varchar("name", { length: 120 }).notNull().unique(),
});

export const permissionsTable = pgTable("permissions", {
  id: varchar("id", { length: 100 }).primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  description: text("description").notNull(),
});

export const rolePermissionsTable = pgTable(
  "role_permissions",
  {
    roleId: varchar("role_id", { length: 80 })
      .notNull()
      .references(() => rolesTable.id, { onDelete: "cascade" }),
    permissionId: varchar("permission_id", { length: 100 })
      .notNull()
      .references(() => permissionsTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.roleId, table.permissionId] }),
  ],
);

export const userRolesTable = pgTable(
  "user_roles",
  {
    userId: varchar("user_id", { length: 80 })
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    roleId: varchar("role_id", { length: 80 })
      .notNull()
      .references(() => rolesTable.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roleId] }),
  ],
);
