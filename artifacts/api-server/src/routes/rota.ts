import { inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  GetRotaSettingsResponse,
  type RotaSettings,
} from "@workspace/api-zod";
import { db, settingsTable } from "@workspace/db";
import { requireAnyPermission } from "../middlewares/auth";

const ROTA_SETTING_KEYS = [
  "weeklyHoursCap",
  "contractedHoursPresets",
  "shiftLengthHours",
  "paidBreakMinutes",
  "minRestHours",
  "minDaysOffPerWeek",
] as const;

async function loadRotaSettings(): Promise<RotaSettings> {
  const rows = await db
    .select({ key: settingsTable.key, value: settingsTable.value })
    .from(settingsTable)
    .where(inArray(settingsTable.key, [...ROTA_SETTING_KEYS]));
  const values = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  return GetRotaSettingsResponse.parse({
    weeklyHoursCap: values.weeklyHoursCap,
    contractedHoursPresets: values.contractedHoursPresets,
    shiftLengthHours: values.shiftLengthHours,
    paidBreakMinutes: values.paidBreakMinutes,
    minRestHours: values.minRestHours,
    minDaysOffPerWeek: values.minDaysOffPerWeek,
  });
}

export function createRotaRouter(
  loadSettings: () => Promise<RotaSettings> = loadRotaSettings,
): IRouter {
  const router: IRouter = Router();
  router.get(
    "/rota/settings",
    requireAnyPermission(["build_rota", "view_rota"]),
    async (_req, res): Promise<void> => {
      res.json(GetRotaSettingsResponse.parse(await loadSettings()));
    },
  );
  return router;
}

export default createRotaRouter();
