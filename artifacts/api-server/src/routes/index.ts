import { Router, type IRouter } from "express";
import adminAccessRouter from "./admin-access";
import adminClubRouter from "./admin-club";
import authRouter from "./auth";
import coverageRouter from "./coverage";
import healthRouter from "./health";
import profileRouter from "./profile";
import rotaRouter from "./rota";
import teamRouter from "./team";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(profileRouter);
router.use(teamRouter);
router.use(adminAccessRouter);
router.use(adminClubRouter);
router.use(rotaRouter);
router.use(coverageRouter);

export default router;
