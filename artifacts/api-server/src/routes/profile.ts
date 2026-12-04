import { eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  GetMyProfileResponse,
  GetStaffProfileParams,
  GetStaffProfileResponse,
  UpdateStaffProfileBody,
  UpdateStaffProfileParams,
  UpdateStaffProfileResponse,
} from "@workspace/api-zod";
import { activityLogTable, db, staffProfilesTable } from "@workspace/db";
import { getStaffProfileRecord } from "../lib/records";
import {
  getAuthContext,
  requireAuthenticated,
  requirePermission,
} from "../middlewares/auth";

const router: IRouter = Router();
const editableFields = new Set([
  "phone",
  "postcode",
  "address",
  "emergencyContactName",
  "emergencyContactPhone",
]);

router.get("/profile", requireAuthenticated, async (req, res): Promise<void> => {
  const currentUser = getAuthContext(res);
  if (!currentUser) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const profile = await getStaffProfileRecord(currentUser.id);
  if (!profile) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }
  res.json(GetMyProfileResponse.parse(profile));
});

router.get(
  "/profile/:userId",
  requireAuthenticated,
  async (req, res): Promise<void> => {
    const params = GetStaffProfileParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const currentUser = getAuthContext(res);
    if (!currentUser) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (
      params.data.userId !== currentUser.id &&
      !currentUser.permissions.includes("view_addresses")
    ) {
      res.status(403).json({ error: "Permission denied" });
      return;
    }

    const profile = await getStaffProfileRecord(params.data.userId);
    if (!profile) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    res.json(GetStaffProfileResponse.parse(profile));
  },
);

router.patch(
  "/profile/:userId",
  requirePermission("edit_own_contact_details"),
  async (req, res): Promise<void> => {
    const params = UpdateStaffProfileParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const currentUser = getAuthContext(res);
    if (!currentUser) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (params.data.userId !== currentUser.id) {
      res.status(403).json({ error: "You can only edit your own profile" });
      return;
    }

    const inputKeys =
      req.body && typeof req.body === "object" && !Array.isArray(req.body)
        ? Object.keys(req.body)
        : [];
    if (inputKeys.some((key) => !editableFields.has(key))) {
      res.status(400).json({ error: "Only contact fields can be changed" });
      return;
    }

    const parsed = UpdateStaffProfileBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (Object.keys(parsed.data).length === 0) {
      res.status(400).json({ error: "At least one contact field is required" });
      return;
    }

    const before = await getStaffProfileRecord(currentUser.id);
    if (!before) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }

    const update: Partial<typeof staffProfilesTable.$inferInsert> = {
      updatedAt: new Date(),
    };
    if ("phone" in parsed.data) update.phone = parsed.data.phone ?? null;
    if ("postcode" in parsed.data) update.postcode = parsed.data.postcode;
    if ("address" in parsed.data) update.address = parsed.data.address ?? null;
    if ("emergencyContactName" in parsed.data) {
      update.emergencyContactName = parsed.data.emergencyContactName ?? null;
    }
    if ("emergencyContactPhone" in parsed.data) {
      update.emergencyContactPhone = parsed.data.emergencyContactPhone ?? null;
    }

    const updatedFields = Object.keys(parsed.data);
    const beforeDetails = Object.fromEntries(
      updatedFields.map((key) => [key, before[key as keyof typeof before]]),
    );

    await db.transaction(async (tx) => {
      await tx
        .update(staffProfilesTable)
        .set(update)
        .where(eq(staffProfilesTable.userId, currentUser.id));

      const afterDetails = Object.fromEntries(
        updatedFields.map((key) => [
          key,
          parsed.data[key as keyof typeof parsed.data],
        ]),
      );
      await tx.insert(activityLogTable).values({
        actorId: currentUser.id,
        action: "profile.updated",
        recordType: "staff_profile",
        recordId: currentUser.id,
        beforeDetails,
        afterDetails,
      });
    });

    const updated = await getStaffProfileRecord(currentUser.id);
    if (!updated) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    res.json(UpdateStaffProfileResponse.parse(updated));
  },
);

export default router;
