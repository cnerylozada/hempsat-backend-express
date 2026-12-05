import { Router } from "express";
import {
  createMulchingCheckIn,
  getMulchingCheckInListByPracticeId,
} from "../controllers/check-ins/mulching/mulching.controller";
import {
  createOrganicAmendmentsCheckIn,
  getOrganicAmendmentsCheckInListByPracticeId,
} from "../controllers/check-ins/organic-amendments/organic-amendments.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { photosUpload } from "../libs/multer";

const router = Router();

router.get(
  "/practices/:areaId/mulching/:practiceId/check-ins",
  authMiddleware,
  getMulchingCheckInListByPracticeId,
);

router.post(
  "/practices/:areaId/mulching/:practiceId/check-ins",
  authMiddleware,
  photosUpload,
  createMulchingCheckIn,
);

router.get(
  "/practices/:areaId/organic-amendments/:practiceId/check-ins",
  authMiddleware,
  getOrganicAmendmentsCheckInListByPracticeId,
);

router.post(
  "/practices/:areaId/organic-amendments/:practiceId/check-ins",
  authMiddleware,
  photosUpload,
  createOrganicAmendmentsCheckIn,
);

export default router;
