import { eq } from "drizzle-orm";
import {
  db,
  permissionsTable,
  rolePermissionsTable,
  rolesTable,
  staffProfilesTable,
  userRolesTable,
  usersTable,
} from "@workspace/db";

export interface AuthContext {
  id: string;
  email: string;
  fullName: string;
  roles: string[];
  permissions: string[];
}

export async function loadAuthContext(userId: string): Promise<AuthContext | null> {
  const [identity] = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      fullName: staffProfilesTable.fullName,
    })
    .from(usersTable)
    .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
    .where(eq(usersTable.id, userId));

  if (!identity) return null;

  const roleRows = await db
    .select({ name: rolesTable.name })
    .from(userRolesTable)
    .innerJoin(rolesTable, eq(userRolesTable.roleId, rolesTable.id))
    .where(eq(userRolesTable.userId, userId));

  const permissionRows = await db
    .select({ id: permissionsTable.id })
    .from(userRolesTable)
    .innerJoin(rolePermissionsTable, eq(userRolesTable.roleId, rolePermissionsTable.roleId))
    .innerJoin(
      permissionsTable,
      eq(rolePermissionsTable.permissionId, permissionsTable.id),
    )
    .where(eq(userRolesTable.userId, userId));

  return {
    ...identity,
    roles: [...new Set(roleRows.map((row) => row.name))],
    permissions: [...new Set(permissionRows.map((row) => row.id))],
  };
}

export async function getStaffProfileRecord(userId: string) {
  const [profile] = await db
    .select({
      userId: usersTable.id,
      email: usersTable.email,
      fullName: staffProfilesTable.fullName,
      phone: staffProfilesTable.phone,
      postcode: staffProfilesTable.postcode,
      address: staffProfilesTable.address,
      emergencyContactName: staffProfilesTable.emergencyContactName,
      emergencyContactPhone: staffProfilesTable.emergencyContactPhone,
      under18: staffProfilesTable.under18,
      contractType: staffProfilesTable.contractType,
      contractedHoursPerWeek: staffProfilesTable.contractedHoursPerWeek,
      overtimeEntitled: staffProfilesTable.overtimeEntitled,
    })
    .from(usersTable)
    .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
    .where(eq(usersTable.id, userId));

  return profile ?? null;
}

