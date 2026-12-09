import { Router, type IRouter, type Response } from "express";
import {
  AddManualCoverageSlotBody,
  AddManualCoverageSlotResponse,
  BuildCoverageWeekResponse,
  CopyCoverageDemandBody,
  CopyCoverageDemandResponse,
  DeleteCoverageSlotResponse,
  GenerateCoverageWeekResponse,
  GetCoverageDemandResponse,
  GetCoverageWeekResponse,
  ListCoverageAreasResponse,
  SaveCoverageDemandBody,
  SaveCoverageDemandResponse,
  UpdateCoverageSlotBody,
  UpdateCoverageSlotResponse,
} from "@workspace/api-zod";
import {
  CoverageDataError,
  coverageData,
} from "../lib/coverage-data";
import { logger } from "../lib/logger";
import { getAuthContext, requirePermission } from "../middlewares/auth";

const router: IRouter = Router();

function sendError(res: Response, error: unknown) {
  if (error instanceof CoverageDataError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  logger.error({ err: error }, "Coverage request failed");
  res.status(500).json({ error: "Coverage operation failed." });
}

router.get(
  "/coverage/areas",
  requirePermission("build_rota"),
  async (_req, res): Promise<void> => {
    try {
      res.json(ListCoverageAreasResponse.parse(await coverageData.listAreas()));
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.get(
  "/coverage/demand",
  requirePermission("build_rota"),
  async (req, res): Promise<void> => {
    try {
      const areaId =
        typeof req.query.areaId === "string" ? req.query.areaId : "";
      const weekday =
        typeof req.query.weekday === "string"
          ? Number(req.query.weekday)
          : Number.NaN;
      const weekStartDate =
        typeof req.query.weekStartDate === "string"
          ? req.query.weekStartDate
          : null;
      const result = await coverageData.getDemandDay(
        areaId,
        weekday,
        weekStartDate,
      );
      res.json(GetCoverageDemandResponse.parse(result));
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.put(
  "/coverage/demand",
  requirePermission("build_rota"),
  async (req, res): Promise<void> => {
    const parsed = SaveCoverageDemandBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const result = await coverageData.saveDemand(
        parsed.data.areaId,
        parsed.data.weekday,
        parsed.data.weekStartDate,
        parsed.data.hours,
      );
      res.json(SaveCoverageDemandResponse.parse(result));
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.post(
  "/coverage/demand/copy",
  requirePermission("build_rota"),
  async (req, res): Promise<void> => {
    const parsed = CopyCoverageDemandBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      res.json(
        CopyCoverageDemandResponse.parse(await coverageData.copyDemand(
          parsed.data.areaId,
          parsed.data.sourceWeekday,
          parsed.data.targetWeekdays,
          parsed.data.weekStartDate,
        )),
      );
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.get(
  "/coverage/weeks/:weekStartDate",
  requirePermission("build_rota"),
  async (req, res): Promise<void> => {
    try {
      const result = await coverageData.getCoverageWeek(
        String(req.params.weekStartDate),
      );
      res.json(GetCoverageWeekResponse.parse(result));
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.post(
  "/coverage/weeks/:weekStartDate/generate",
  requirePermission("build_rota"),
  async (req, res): Promise<void> => {
    try {
      const result = await coverageData.generateCoverageWeek(
        String(req.params.weekStartDate),
      );
      res.json(GenerateCoverageWeekResponse.parse(result));
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.post(
  "/coverage/weeks/:weekStartDate/build",
  requirePermission("build_rota"),
  async (_req, res): Promise<void> => {
    const actor = getAuthContext(res);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    try {
      const result = await coverageData.buildRota(
        String(_req.params.weekStartDate),
        actor.id,
      );
      res.json(BuildCoverageWeekResponse.parse(result));
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.post(
  "/coverage/weeks/:weekStartDate/slots",
  requirePermission("build_rota"),
  async (req, res): Promise<void> => {
    const parsed = AddManualCoverageSlotBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const result = await coverageData.addManualSlot(
        String(req.params.weekStartDate),
        parsed.data,
      );
      res.status(201).json(AddManualCoverageSlotResponse.parse(result));
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.patch(
  "/coverage/slots/:slotId",
  requirePermission("build_rota"),
  async (req, res): Promise<void> => {
    const parsed = UpdateCoverageSlotBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const result = await coverageData.updateSlot(
        String(req.params.slotId),
        parsed.data.startTime,
      );
      res.json(UpdateCoverageSlotResponse.parse(result));
    } catch (error) {
      sendError(res, error);
    }
  },
);

router.delete(
  "/coverage/slots/:slotId",
  requirePermission("build_rota"),
  async (req, res): Promise<void> => {
    try {
      const result = await coverageData.deleteSlot(
        String(req.params.slotId),
      );
      res.json(DeleteCoverageSlotResponse.parse(result));
    } catch (error) {
      sendError(res, error);
    }
  },
);

export default router;
