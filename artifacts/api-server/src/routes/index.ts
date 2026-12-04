import { Router, type IRouter } from "express";
import adminAccessRouter from "./admin-access";
import adminClubRouter from "./admin-club";
import authRouter from "./auth";
import healthRouter from "./health";
import profileRouter from "./profile";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(profileRouter);
router.use(adminAccessRouter);
router.use(adminClubRouter);

export default router;
