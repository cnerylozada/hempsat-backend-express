import { Router } from "express";
import { getMulchingCheckInListByPracticeId } from "../controllers/check-ins/mulching/mulching.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const router = Router();

router.get(
  "/practices/:areaId/mulching/:practiceId/check-ins",
  authMiddleware,
  getMulchingCheckInListByPracticeId,
);

export default router;
