import { asc, eq } from "drizzle-orm";
import {
  areasTable,
  db,
  permissionsTable,
  rolePermissionsTable,
  rolesTable,
  setShiftsTable,
  staffAreaApprovalsTable,
  staffProfilesTable,
  usualPatternsTable,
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
      active: usersTable.active,
    })
    .from(usersTable)
    .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
    .where(eq(usersTable.id, userId));

  if (!identity?.active) return null;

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
      active: usersTable.active,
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
      homeAreaId: staffProfilesTable.homeAreaId,
      homeAreaName: areasTable.name,
      shiftType: staffProfilesTable.shiftType,
    })
    .from(usersTable)
    .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
    .leftJoin(areasTable, eq(areasTable.id, staffProfilesTable.homeAreaId))
    .where(eq(usersTable.id, userId));

  if (!profile) return null;

  const [approvedAreas, setShifts, patterns, roles] = await Promise.all([
    db
      .select({
        id: areasTable.id,
        name: areasTable.name,
        retired: areasTable.retired,
      })
      .from(staffAreaApprovalsTable)
      .innerJoin(areasTable, eq(areasTable.id, staffAreaApprovalsTable.areaId))
      .where(eq(staffAreaApprovalsTable.userId, userId))
      .orderBy(asc(areasTable.name)),
    db
      .select({
        id: setShiftsTable.id,
        weekday: setShiftsTable.weekday,
        startTime: setShiftsTable.startTime,
        endTime: setShiftsTable.endTime,
        areaId: setShiftsTable.areaId,
        areaName: areasTable.name,
      })
      .from(setShiftsTable)
      .innerJoin(areasTable, eq(areasTable.id, setShiftsTable.areaId))
      .where(eq(setShiftsTable.userId, userId))
      .orderBy(asc(setShiftsTable.weekday), asc(setShiftsTable.startTime)),
    db
      .select({
        id: usualPatternsTable.id,
        weekday: usualPatternsTable.weekday,
        startTime: usualPatternsTable.startTime,
        areaId: usualPatternsTable.areaId,
        areaName: areasTable.name,
      })
      .from(usualPatternsTable)
      .innerJoin(areasTable, eq(areasTable.id, usualPatternsTable.areaId))
      .where(eq(usualPatternsTable.userId, userId))
      .orderBy(asc(usualPatternsTable.weekday)),
    db
      .select({ name: rolesTable.name })
      .from(userRolesTable)
      .innerJoin(rolesTable, eq(rolesTable.id, userRolesTable.roleId))
      .where(eq(userRolesTable.userId, userId))
      .orderBy(asc(rolesTable.name)),
  ]);

  return {
    ...profile,
    approvedAreas,
    setShifts,
    usualPatterns: patterns.map((pattern) => ({
      ...pattern,
      endTime: addHours(pattern.startTime, 8),
    })),
    roles: roles.map((role) => role.name),
  };
}

function addHours(time: string, hours: number): string {
  const [hour, minute] = time.split(":").map(Number);
  const total = hour * 60 + minute + hours * 60;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export async function listTeamMemberRecords() {
  const rows = await db
    .select({
      userId: usersTable.id,
      email: usersTable.email,
      fullName: staffProfilesTable.fullName,
      contractType: staffProfilesTable.contractType,
      contractedHoursPerWeek: staffProfilesTable.contractedHoursPerWeek,
      shiftType: staffProfilesTable.shiftType,
      homeAreaId: staffProfilesTable.homeAreaId,
      homeAreaName: areasTable.name,
      roleName: rolesTable.name,
    })
    .from(usersTable)
    .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
    .leftJoin(areasTable, eq(areasTable.id, staffProfilesTable.homeAreaId))
    .leftJoin(userRolesTable, eq(userRolesTable.userId, usersTable.id))
    .leftJoin(rolesTable, eq(rolesTable.id, userRolesTable.roleId))
    .where(eq(usersTable.active, true))
    .orderBy(asc(staffProfilesTable.fullName));

  const members = new Map<
    string,
    {
      userId: string;
      email: string;
      fullName: string;
      contractType: string;
      contractedHoursPerWeek: number | null;
      shiftType: string;
      homeAreaId: string | null;
      homeAreaName: string | null;
      roles: string[];
    }
  >();
  for (const row of rows) {
    const member = members.get(row.userId) ?? {
      userId: row.userId,
      email: row.email,
      fullName: row.fullName,
      contractType: row.contractType,
      contractedHoursPerWeek: row.contractedHoursPerWeek,
      shiftType: row.shiftType,
      homeAreaId: row.homeAreaId,
      homeAreaName: row.homeAreaName,
      roles: [],
    };
    if (row.roleName) member.roles.push(row.roleName);
    members.set(row.userId, member);
  }
  return [...members.values()].filter(
    (member) => !member.roles.includes("Administrator"),
  );
}

