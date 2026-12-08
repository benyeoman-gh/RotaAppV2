import { eq, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  CreateAreaBody,
  CreateAreaResponse,
  GetSettingsResponse,
  ListAreasResponse,
  ListOpeningHoursResponse,
  UpdateAreaBody,
  UpdateAreaParams,
  UpdateAreaResponse,
  UpdateOpeningHoursBody,
  UpdateOpeningHoursParams,
  UpdateOpeningHoursResponse,
  UpdateSettingsBody,
  UpdateSettingsResponse,
} from "@workspace/api-zod";
import {
  activityLogTable,
  areasTable,
  db,
  openingHoursTable,
  settingsTable,
} from "@workspace/db";
import { getAuthContext, requirePermission } from "../middlewares/auth";

const router: IRouter = Router();
const dayNames = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

router.get(
  "/admin/areas",
  requirePermission("manage_areas"),
  async (_req, res): Promise<void> => {
    const areas = await db
      .select({
        id: areasTable.id,
        name: areasTable.name,
        retired: areasTable.retired,
      })
      .from(areasTable)
      .orderBy(areasTable.name);
    res.json(ListAreasResponse.parse(areas));
  },
);

router.post(
  "/admin/areas",
  requirePermission("manage_areas"),
  async (req, res): Promise<void> => {
    const parsed = CreateAreaBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const name = parsed.data.name.trim();
    if (!name) {
      res.status(400).json({ error: "Area name is required" });
      return;
    }
    const [existing] = await db
      .select({ id: areasTable.id })
      .from(areasTable)
      .where(sql`lower(${areasTable.name}) = lower(${name})`);
    if (existing) {
      res.status(409).json({ error: "An area with that name already exists" });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const [area] = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(areasTable)
        .values({ name })
        .returning({
          id: areasTable.id,
          name: areasTable.name,
          retired: areasTable.retired,
        });
      await tx.insert(activityLogTable).values({
        actorId: actor.id,
        action: "area.created",
        recordType: "area",
        recordId: created.id,
        beforeDetails: {},
        afterDetails: created,
      });
      return [created];
    });
    res.status(201).json(CreateAreaResponse.parse(area));
  },
);

router.patch(
  "/admin/areas/:areaId",
  requirePermission("manage_areas"),
  async (req, res): Promise<void> => {
    const params = UpdateAreaParams.safeParse(req.params);
    const parsed = UpdateAreaBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const updates: Partial<typeof areasTable.$inferInsert> = {};
    if (typeof parsed.data.name === "string") {
      const name = parsed.data.name.trim();
      if (!name) {
        res.status(400).json({ error: "Area name is required" });
        return;
      }
      const [duplicate] = await db
        .select({ id: areasTable.id })
        .from(areasTable)
        .where(
          sql`lower(${areasTable.name}) = lower(${name}) AND ${areasTable.id} <> ${params.data.areaId}`,
        );
      if (duplicate) {
        res.status(409).json({ error: "An area with that name already exists" });
        return;
      }
      updates.name = name;
    }
    if (typeof parsed.data.retired === "boolean") {
      updates.retired = parsed.data.retired;
    }
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "Provide a name or retirement status" });
      return;
    }

    const [before] = await db
      .select()
      .from(areasTable)
      .where(eq(areasTable.id, params.data.areaId));
    if (!before) {
      res.status(404).json({ error: "Area not found" });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const [area] = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(areasTable)
        .set(updates)
        .where(eq(areasTable.id, before.id))
        .returning({
          id: areasTable.id,
          name: areasTable.name,
          retired: areasTable.retired,
        });
      await tx.insert(activityLogTable).values({
        actorId: actor.id,
        action: "area.updated",
        recordType: "area",
        recordId: before.id,
        beforeDetails: before,
        afterDetails: updated,
      });
      return [updated];
    });
    res.json(UpdateAreaResponse.parse(area));
  },
);

router.get(
  "/admin/opening-hours",
  requirePermission("manage_settings"),
  async (_req, res): Promise<void> => {
    const rows = await db
      .select({
        id: openingHoursTable.id,
        areaId: openingHoursTable.areaId,
        areaName: areasTable.name,
        weekday: openingHoursTable.weekday,
        opensAt: openingHoursTable.opensAt,
        closesAt: openingHoursTable.closesAt,
        closed: openingHoursTable.closed,
      })
      .from(openingHoursTable)
      .innerJoin(areasTable, eq(openingHoursTable.areaId, areasTable.id))
      .orderBy(areasTable.name, openingHoursTable.weekday);
    const result = rows.map((row) => ({
      ...row,
      dayName: dayNames[row.weekday - 1] ?? "Unknown day",
    }));
    res.json(ListOpeningHoursResponse.parse(result));
  },
);

router.put(
  "/admin/opening-hours/:hoursId",
  requirePermission("manage_settings"),
  async (req, res): Promise<void> => {
    const params = UpdateOpeningHoursParams.safeParse(req.params);
    const parsed = UpdateOpeningHoursBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (
      !parsed.data.closed &&
      parsed.data.opensAt >= parsed.data.closesAt
    ) {
      res.status(400).json({ error: "Closing time must be after opening time" });
      return;
    }
    const [before] = await db
      .select()
      .from(openingHoursTable)
      .where(eq(openingHoursTable.id, params.data.hoursId));
    if (!before) {
      res.status(404).json({ error: "Opening hours not found" });
      return;
    }

    const [updated] = await db.transaction(async (tx) => {
      const [saved] = await tx
        .update(openingHoursTable)
        .set(parsed.data)
        .where(eq(openingHoursTable.id, before.id))
        .returning();
      await tx.insert(activityLogTable).values({
        actorId: actor.id,
        action: "opening_hours.updated",
        recordType: "opening_hours",
        recordId: before.id,
        beforeDetails: before,
        afterDetails: saved,
      });
      return [saved];
    });
    const [area] = await db
      .select({ name: areasTable.name })
      .from(areasTable)
      .where(eq(areasTable.id, updated.areaId));
    res.json(
      UpdateOpeningHoursResponse.parse({
        id: updated.id,
        areaId: updated.areaId,
        areaName: area?.name ?? "Unknown area",
        weekday: updated.weekday,
        dayName: dayNames[updated.weekday - 1] ?? "Unknown day",
        opensAt: updated.opensAt,
        closesAt: updated.closesAt,
        closed: updated.closed,
      }),
    );
  },
);

async function getCurrentSettings() {
  const rows = await db.select().from(settingsTable);
  const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return GetSettingsResponse.parse({
    weeklyHoursCap: values.weeklyHoursCap,
    withdrawalNoticeHours: values.withdrawalNoticeHours,
    autoSelectHours: values.autoSelectHours,
    urgentShiftHours: values.urgentShiftHours,
    contractedFirstPriority: values.contractedFirstPriority,
    contractedHoursPresets: values.contractedHoursPresets,
    weekStarts: values.weekStarts,
    shiftLengthHours: values.shiftLengthHours,
    paidBreakMinutes: values.paidBreakMinutes,
    minRestHours: values.minRestHours,
    minDaysOffPerWeek: values.minDaysOffPerWeek,
  });
}

router.get(
  "/admin/settings",
  requirePermission("manage_settings"),
  async (_req, res): Promise<void> => {
    res.json(await getCurrentSettings());
  },
);

router.put(
  "/admin/settings",
  requirePermission("manage_settings"),
  async (req, res): Promise<void> => {
    const parsed = UpdateSettingsBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    const before = await getCurrentSettings();
    const settings = parsed.data;
    await db.transaction(async (tx) => {
      for (const [key, value] of Object.entries(settings)) {
        await tx
          .insert(settingsTable)
          .values({ key, value })
          .onConflictDoUpdate({
            target: settingsTable.key,
            set: { value, updatedAt: new Date() },
          });
      }
      await tx.insert(activityLogTable).values({
        actorId: actor.id,
        action: "settings.updated",
        recordType: "settings",
        recordId: "club",
        beforeDetails: before,
        afterDetails: settings,
      });
    });
    res.json(UpdateSettingsResponse.parse(await getCurrentSettings()));
  },
);

export default router;
