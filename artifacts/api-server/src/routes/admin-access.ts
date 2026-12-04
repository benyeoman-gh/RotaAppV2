import { eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  ListRolesAndPermissionsResponse,
  ListUsersAndRolesResponse,
  SetRolePermissionsBody,
  SetRolePermissionsParams,
  SetRolePermissionsResponse,
  SetUserRolesBody,
  SetUserRolesParams,
  SetUserRolesResponse,
} from "@workspace/api-zod";
import {
  activityLogTable,
  db,
  permissionsTable,
  rolePermissionsTable,
  rolesTable,
  staffProfilesTable,
  userRolesTable,
  usersTable,
} from "@workspace/db";
import {
  getAuthContext,
  requirePermission,
} from "../middlewares/auth";

const router: IRouter = Router();

async function getUserRoleSummary(userId: string) {
  const [user] = await db
    .select({
      id: usersTable.id,
      email: usersTable.email,
      fullName: staffProfilesTable.fullName,
    })
    .from(usersTable)
    .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
    .where(eq(usersTable.id, userId));
  if (!user) return null;

  const assignments = await db
    .select({ id: rolesTable.id, name: rolesTable.name })
    .from(userRolesTable)
    .innerJoin(rolesTable, eq(userRolesTable.roleId, rolesTable.id))
    .where(eq(userRolesTable.userId, userId));
  return {
    ...user,
    roleIds: assignments.map((role) => role.id),
    roleNames: assignments.map((role) => role.name),
  };
}

router.get(
  "/admin/users",
  requirePermission("manage_users"),
  async (req, res): Promise<void> => {
    const rows = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        fullName: staffProfilesTable.fullName,
        roleId: rolesTable.id,
        roleName: rolesTable.name,
      })
      .from(usersTable)
      .innerJoin(staffProfilesTable, eq(staffProfilesTable.userId, usersTable.id))
      .leftJoin(userRolesTable, eq(userRolesTable.userId, usersTable.id))
      .leftJoin(rolesTable, eq(userRolesTable.roleId, rolesTable.id))
      .orderBy(staffProfilesTable.fullName);

    const users = new Map<
      string,
      {
        id: string;
        email: string;
        fullName: string;
        roleIds: string[];
        roleNames: string[];
      }
    >();
    for (const row of rows) {
      const entry = users.get(row.id) ?? {
        id: row.id,
        email: row.email,
        fullName: row.fullName,
        roleIds: [],
        roleNames: [],
      };
      if (row.roleId && row.roleName) {
        entry.roleIds.push(row.roleId);
        entry.roleNames.push(row.roleName);
      }
      users.set(row.id, entry);
    }

    res.json(ListUsersAndRolesResponse.parse([...users.values()]));
  },
);

router.put(
  "/admin/users/:userId/roles",
  requirePermission("manage_roles"),
  async (req, res): Promise<void> => {
    const params = SetUserRolesParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const body = SetUserRolesBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const roleIds = [...new Set(body.data.roleIds)];
    const [targetUser] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, params.data.userId));
    if (!targetUser) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    const validRoles =
      roleIds.length > 0
        ? await db
            .select({ id: rolesTable.id })
            .from(rolesTable)
            .where(inArray(rolesTable.id, roleIds))
        : [];
    if (validRoles.length !== roleIds.length) {
      res.status(400).json({ error: "One or more role IDs are invalid" });
      return;
    }
    const before = await db
      .select({ roleId: userRolesTable.roleId })
      .from(userRolesTable)
      .where(eq(userRolesTable.userId, targetUser.id));
    const beforeRoleIds = before.map((row) => row.roleId);

    await db.transaction(async (tx) => {
      await tx
        .delete(userRolesTable)
        .where(eq(userRolesTable.userId, targetUser.id));
      if (roleIds.length > 0) {
        await tx
          .insert(userRolesTable)
          .values(roleIds.map((roleId) => ({ userId: targetUser.id, roleId })));
      }
      await tx.insert(activityLogTable).values({
        actorId: actor.id,
        action: "user.roles_changed",
        recordType: "user",
        recordId: targetUser.id,
        beforeDetails: { roleIds: beforeRoleIds },
        afterDetails: { roleIds },
      });
    });

    const updated = await getUserRoleSummary(targetUser.id);
    if (!updated) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    req.log.info({ actorId: actor.id, userId: targetUser.id }, "User roles changed");
    res.json(SetUserRolesResponse.parse(updated));
  },
);

router.get(
  "/admin/roles",
  requirePermission("manage_roles"),
  async (_req, res): Promise<void> => {
    const permissionCatalog = await db
      .select({
        id: permissionsTable.id,
        name: permissionsTable.name,
        description: permissionsTable.description,
      })
      .from(permissionsTable)
      .orderBy(permissionsTable.name);
    const rows = await db
      .select({
        roleId: rolesTable.id,
        roleName: rolesTable.name,
        permissionId: permissionsTable.id,
        permissionName: permissionsTable.name,
        permissionDescription: permissionsTable.description,
      })
      .from(rolesTable)
      .leftJoin(
        rolePermissionsTable,
        eq(rolePermissionsTable.roleId, rolesTable.id),
      )
      .leftJoin(
        permissionsTable,
        eq(rolePermissionsTable.permissionId, permissionsTable.id),
      )
      .orderBy(rolesTable.name, permissionsTable.name);

    const roleMap = new Map<
      string,
      {
        id: string;
        name: string;
        permissions: { id: string; name: string; description: string }[];
      }
    >();
    for (const row of rows) {
      const role = roleMap.get(row.roleId) ?? {
        id: row.roleId,
        name: row.roleName,
        permissions: [],
      };
      if (
        row.permissionId &&
        row.permissionName &&
        row.permissionDescription
      ) {
        role.permissions.push({
          id: row.permissionId,
          name: row.permissionName,
          description: row.permissionDescription,
        });
      }
      roleMap.set(row.roleId, role);
    }

    res.json(
      ListRolesAndPermissionsResponse.parse({
        roles: [...roleMap.values()],
        permissionCatalog,
      }),
    );
  },
);

router.put(
  "/admin/roles/:roleId/permissions",
  requirePermission("manage_roles"),
  async (req, res): Promise<void> => {
    const params = SetRolePermissionsParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const body = SetRolePermissionsBody.safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const [role] = await db
      .select({ id: rolesTable.id, name: rolesTable.name })
      .from(rolesTable)
      .where(eq(rolesTable.id, params.data.roleId));
    if (!role) {
      res.status(404).json({ error: "Role not found" });
      return;
    }
    const permissionIds = [...new Set(body.data.permissionIds)];
    const validPermissions =
      permissionIds.length > 0
        ? await db
            .select({ id: permissionsTable.id })
            .from(permissionsTable)
            .where(inArray(permissionsTable.id, permissionIds))
        : [];
    if (validPermissions.length !== permissionIds.length) {
      res.status(400).json({ error: "One or more permission IDs are invalid" });
      return;
    }
    const before = await db
      .select({ permissionId: rolePermissionsTable.permissionId })
      .from(rolePermissionsTable)
      .where(eq(rolePermissionsTable.roleId, role.id));
    const beforePermissionIds = before.map((item) => item.permissionId);

    await db.transaction(async (tx) => {
      await tx
        .delete(rolePermissionsTable)
        .where(eq(rolePermissionsTable.roleId, role.id));
      if (permissionIds.length > 0) {
        await tx
          .insert(rolePermissionsTable)
          .values(permissionIds.map((permissionId) => ({
            roleId: role.id,
            permissionId,
          })));
      }
      await tx.insert(activityLogTable).values({
        actorId: actor.id,
        action: "role.permissions_changed",
        recordType: "role",
        recordId: role.id,
        beforeDetails: { permissionIds: beforePermissionIds },
        afterDetails: { permissionIds },
      });
    });

    const permissionRows = await db
      .select({
        id: permissionsTable.id,
        name: permissionsTable.name,
        description: permissionsTable.description,
      })
      .from(rolePermissionsTable)
      .innerJoin(
        permissionsTable,
        eq(rolePermissionsTable.permissionId, permissionsTable.id),
      )
      .where(eq(rolePermissionsTable.roleId, role.id));
    req.log.info({ actorId: actor.id, roleId: role.id }, "Role permissions changed");
    res.json(
      SetRolePermissionsResponse.parse({
        id: role.id,
        name: role.name,
        permissions: permissionRows,
      }),
    );
  },
);

export default router;
