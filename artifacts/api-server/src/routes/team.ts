import { and, asc, eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  GetTeamMemberParams,
  GetTeamMemberResponse,
  ListTeamAreasResponse,
  ListTeamMembersResponse,
  ReplaceSetShiftsBody,
  ReplaceSetShiftsParams,
  ReplaceSetShiftsResponse,
  ReplaceUsualPatternsBody,
  ReplaceUsualPatternsParams,
  ReplaceUsualPatternsResponse,
  UpdateTeamMemberBody,
  UpdateTeamMemberParams,
  UpdateTeamMemberResponse,
} from "@workspace/api-zod";
import {
  activityLogTable,
  areasTable,
  db,
  openingHoursTable,
  setShiftsTable,
  staffAreaApprovalsTable,
  staffProfilesTable,
  usualPatternsTable,
} from "@workspace/db";
import { getStaffProfileRecord, listTeamMemberRecords } from "../lib/records";
import {
  validateSetShiftRows,
  validateUsualPatternRows,
  type OpeningWindow,
} from "../lib/staff-scheduling";
import { getAuthContext, requirePermission } from "../middlewares/auth";

const router: IRouter = Router();

async function findOpenings(areaIds: string[]): Promise<OpeningWindow[]> {
  if (areaIds.length === 0) return [];
  return db
    .select({
      areaId: openingHoursTable.areaId,
      weekday: openingHoursTable.weekday,
      opensAt: openingHoursTable.opensAt,
      closesAt: openingHoursTable.closesAt,
      closed: openingHoursTable.closed,
    })
    .from(openingHoursTable)
    .where(inArray(openingHoursTable.areaId, areaIds));
}

async function listActiveAreas(areaIds: string[]) {
  if (areaIds.length === 0) return [];
  return db
    .select({ id: areasTable.id, name: areasTable.name })
    .from(areasTable)
    .where(and(inArray(areasTable.id, areaIds), eq(areasTable.retired, false)));
}

function sameStringSet(left: string[], right: string[]): boolean {
  return left.length === right.length && [...left].sort().every((value, index) => value === [...right].sort()[index]);
}

function sameRows<T extends Record<string, string | number>>(
  left: T[],
  right: T[],
  keys: (keyof T)[],
): boolean {
  const normalize = (rows: T[]) =>
    rows
      .map((row) => keys.map((key) => String(row[key])).join("|"))
      .sort();
  return JSON.stringify(normalize(left)) === JSON.stringify(normalize(right));
}

router.get(
  "/team",
  requirePermission("manage_contracts"),
  async (_req, res): Promise<void> => {
    res.json(ListTeamMembersResponse.parse(await listTeamMemberRecords()));
  },
);

router.get(
  "/team/areas",
  requirePermission("manage_contracts"),
  async (_req, res): Promise<void> => {
    const areas = await db
      .select({
        id: areasTable.id,
        name: areasTable.name,
        retired: areasTable.retired,
      })
      .from(areasTable)
      .where(eq(areasTable.retired, false))
      .orderBy(asc(areasTable.name));
    res.json(ListTeamAreasResponse.parse(areas));
  },
);

router.get(
  "/team/:userId",
  requirePermission("manage_contracts"),
  async (req, res): Promise<void> => {
    const params = GetTeamMemberParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const profile = await getStaffProfileRecord(params.data.userId);
    if (!profile) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    res.json(GetTeamMemberResponse.parse(profile));
  },
);

router.patch(
  "/team/:userId",
  requirePermission("manage_contracts"),
  async (req, res): Promise<void> => {
    const params = UpdateTeamMemberParams.safeParse(req.params);
    const body = UpdateTeamMemberBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const before = await getStaffProfileRecord(params.data.userId);
    if (!before) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }

    const isManager = before.roles.includes("Manager");
    const isAdministrator = before.roles.includes("Administrator");
    let contractType = body.data.contractType ?? before.contractType;
    let contractedHoursPerWeek =
      body.data.contractedHoursPerWeek === undefined
        ? before.contractedHoursPerWeek
        : body.data.contractedHoursPerWeek;
    let overtimeEntitled = body.data.overtimeEntitled ?? before.overtimeEntitled;
    const under18 = body.data.under18 ?? before.under18;
    const homeAreaId =
      body.data.homeAreaId === undefined ? before.homeAreaId : body.data.homeAreaId;
    const shiftType = body.data.shiftType ?? before.shiftType;
    const approvedAreaIds =
      body.data.approvedAreaIds ?? before.approvedAreas
        .filter((area) => !area.retired)
        .map((area) => area.id);

    if (isManager) {
      if (
        (body.data.contractType !== undefined && body.data.contractType !== "contracted") ||
        (body.data.contractedHoursPerWeek !== undefined &&
          body.data.contractedHoursPerWeek !== 40) ||
        body.data.overtimeEntitled === true
      ) {
        res.status(400).json({
          error: "Managers must remain on 40-hour contracts and are outside overtime checks.",
        });
        return;
      }
      contractType = "contracted";
      contractedHoursPerWeek = 40;
      overtimeEntitled = false;
    } else if (contractType === "casual") {
      if (
        body.data.contractedHoursPerWeek !== undefined &&
        body.data.contractedHoursPerWeek !== null
      ) {
        res.status(400).json({ error: "Casual contracts must have zero contracted hours." });
        return;
      }
      contractedHoursPerWeek = null;
    } else if (
      contractedHoursPerWeek === null ||
      !Number.isFinite(contractedHoursPerWeek) ||
      contractedHoursPerWeek <= 0 ||
      contractedHoursPerWeek > 999.99
    ) {
      res.status(400).json({
        error: "Contracted hours must be greater than zero and no more than 999.99.",
      });
      return;
    }

    if (approvedAreaIds.length === 0) {
      res.status(400).json({ error: "Select at least one approved area." });
      return;
    }
    const activeAreas = await listActiveAreas(approvedAreaIds);
    if (activeAreas.length !== new Set(approvedAreaIds).size) {
      res.status(400).json({ error: "One or more approved areas are invalid or retired." });
      return;
    }
    if (homeAreaId) {
      const homeArea = activeAreas.find((area) => area.id === homeAreaId);
      if (!homeArea || !["Restaurant", "Bar"].includes(homeArea.name)) {
        res.status(400).json({ error: "Home team must be Restaurant or Bar." });
        return;
      }
    } else if (!isManager && !isAdministrator) {
      res.status(400).json({ error: "Select a Restaurant or Bar home team." });
      return;
    }
    if (homeAreaId && !approvedAreaIds.includes(homeAreaId)) {
      res.status(400).json({ error: "The home team must also be an approved area." });
      return;
    }

    const existingScheduleAreaIds = [
      ...before.setShifts.map((row) => row.areaId),
      ...before.usualPatterns.map((row) => row.areaId),
    ];
    if (existingScheduleAreaIds.some((areaId) => !approvedAreaIds.includes(areaId))) {
      res.status(400).json({
        error: "Update or remove shifts in unapproved areas before changing approvals.",
      });
      return;
    }

    const afterDetails = {
      contractType,
      contractedHoursPerWeek,
      overtimeEntitled,
      under18,
      homeAreaId,
      approvedAreaIds: [...approvedAreaIds].sort(),
      shiftType,
    };
    const beforeDetails = {
      contractType: before.contractType,
      contractedHoursPerWeek: before.contractedHoursPerWeek,
      overtimeEntitled: before.overtimeEntitled,
      under18: before.under18,
      homeAreaId: before.homeAreaId,
      approvedAreaIds: before.approvedAreas.map((area) => area.id).sort(),
      shiftType: before.shiftType,
    };
    const approvalChanged = !sameStringSet(
      beforeDetails.approvedAreaIds,
      afterDetails.approvedAreaIds,
    );
    const employmentChanged =
      JSON.stringify({ ...beforeDetails, approvedAreaIds: undefined }) !==
      JSON.stringify({ ...afterDetails, approvedAreaIds: undefined });

    if (approvalChanged || employmentChanged) {
      await db.transaction(async (tx) => {
        await tx
          .update(staffProfilesTable)
          .set({
            contractType,
            contractedHoursPerWeek,
            overtimeEntitled,
            under18,
            homeAreaId,
            shiftType,
            updatedAt: new Date(),
          })
          .where(eq(staffProfilesTable.userId, params.data.userId));
        if (approvalChanged) {
          await tx
            .delete(staffAreaApprovalsTable)
            .where(eq(staffAreaApprovalsTable.userId, params.data.userId));
          await tx.insert(staffAreaApprovalsTable).values(
            approvedAreaIds.map((areaId) => ({
              userId: params.data.userId,
              areaId,
            })),
          );
        }
        await tx.insert(activityLogTable).values({
          actorId: actor.id,
          action: "profile.employment_updated",
          recordType: "staff_profile",
          recordId: params.data.userId,
          beforeDetails,
          afterDetails,
        });
      });
    }

    const updated = await getStaffProfileRecord(params.data.userId);
    if (!updated) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    res.json(UpdateTeamMemberResponse.parse(updated));
  },
);

router.put(
  "/team/:userId/set-shifts",
  requirePermission("manage_contracts"),
  async (req, res): Promise<void> => {
    const params = ReplaceSetShiftsParams.safeParse(req.params);
    const body = ReplaceSetShiftsBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const before = await getStaffProfileRecord(params.data.userId);
    if (!before) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    const rows = body.data.shifts;
    if (before.roles.includes("Manager") && rows.length > 0) {
      res.status(400).json({ error: "Managers do not have coverage set shifts in this phase." });
      return;
    }
    const inputAreaIds = [...new Set(rows.map((row) => row.areaId))];
    const activeAreas = await listActiveAreas(inputAreaIds);
    if (activeAreas.length !== inputAreaIds.length) {
      res.status(400).json({ error: "One or more set-shift areas are invalid or retired." });
      return;
    }
    const error = validateSetShiftRows({
      rows,
      shiftType: before.shiftType as "standard" | "fixed" | "short",
      approvedAreaIds: before.approvedAreas
        .filter((area) => !area.retired)
        .map((area) => area.id),
      openings: await findOpenings(inputAreaIds),
    });
    if (error) {
      res.status(400).json({ error });
      return;
    }

    const beforeRows = before.setShifts.map((row) => ({
      weekday: row.weekday,
      startTime: row.startTime,
      endTime: row.endTime,
      areaId: row.areaId,
    }));
    const same = sameRows(
      beforeRows,
      rows,
      ["weekday", "startTime", "endTime", "areaId"],
    );
    if (!same) {
      await db.transaction(async (tx) => {
        await tx
          .delete(setShiftsTable)
          .where(eq(setShiftsTable.userId, params.data.userId));
        if (rows.length > 0) {
          await tx.insert(setShiftsTable).values(
            rows.map((row) => ({
              ...row,
              userId: params.data.userId,
              updatedAt: new Date(),
            })),
          );
        }
        await tx.insert(activityLogTable).values({
          actorId: actor.id,
          action: "profile.set_shifts_updated",
          recordType: "staff_profile",
          recordId: params.data.userId,
          beforeDetails: { setShifts: beforeRows },
          afterDetails: { setShifts: rows },
        });
      });
    }

    const updated = await getStaffProfileRecord(params.data.userId);
    if (!updated) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    res.json(ReplaceSetShiftsResponse.parse(updated));
  },
);

router.put(
  "/team/:userId/usual-patterns",
  requirePermission("manage_contracts"),
  async (req, res): Promise<void> => {
    const params = ReplaceUsualPatternsParams.safeParse(req.params);
    const body = ReplaceUsualPatternsBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!body.success) {
      res.status(400).json({ error: body.error.message });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const before = await getStaffProfileRecord(params.data.userId);
    if (!before) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    const rows = body.data.patterns;
    const inputAreaIds = [...new Set(rows.map((row) => row.areaId))];
    const activeAreas = await listActiveAreas(inputAreaIds);
    if (activeAreas.length !== inputAreaIds.length) {
      res.status(400).json({ error: "One or more pattern areas are invalid or retired." });
      return;
    }
    const error = validateUsualPatternRows({
      rows,
      shiftType: before.shiftType as "standard" | "fixed" | "short",
      contractType: before.contractType as "contracted" | "casual",
      isManager: before.roles.includes("Manager"),
      approvedAreaIds: before.approvedAreas
        .filter((area) => !area.retired)
        .map((area) => area.id),
      openings: await findOpenings(inputAreaIds),
    });
    if (error) {
      res.status(400).json({ error });
      return;
    }

    const beforeRows = before.usualPatterns.map((row) => ({
      weekday: row.weekday,
      startTime: row.startTime,
      areaId: row.areaId,
    }));
    const same = sameRows(beforeRows, rows, ["weekday", "startTime", "areaId"]);
    if (!same) {
      await db.transaction(async (tx) => {
        await tx
          .delete(usualPatternsTable)
          .where(eq(usualPatternsTable.userId, params.data.userId));
        if (rows.length > 0) {
          await tx.insert(usualPatternsTable).values(
            rows.map((row) => ({
              ...row,
              userId: params.data.userId,
              updatedAt: new Date(),
            })),
          );
        }
        await tx.insert(activityLogTable).values({
          actorId: actor.id,
          action: "profile.usual_patterns_updated",
          recordType: "staff_profile",
          recordId: params.data.userId,
          beforeDetails: { usualPatterns: beforeRows },
          afterDetails: { usualPatterns: rows },
        });
      });
    }

    const updated = await getStaffProfileRecord(params.data.userId);
    if (!updated) {
      res.status(404).json({ error: "Staff member not found" });
      return;
    }
    res.json(ReplaceUsualPatternsResponse.parse(updated));
  },
);

export default router;
