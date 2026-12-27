import { Router } from "express";
import {
  registerMulchingCheckIn,
  getMulchingCheckInListByPracticeId,
} from "../controllers/check-ins/mulching/mulching.controller";
import {
  registerOrganicAmendmentsCheckIn,
  getOrganicAmendmentsCheckInListByPracticeId,
} from "../controllers/check-ins/organic-amendments/organic-amendments.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { photosUpload } from "../libs/multer";

const MAX_CHECK_IN_PHOTOS = 4;

const router = Router();

router.get(
  "/practices/:areaId/mulching/:practiceId/check-ins",
  authMiddleware,
  getMulchingCheckInListByPracticeId,
);

router.post(
  "/practices/:areaId/mulching/:practiceId/check-ins",
  authMiddleware,
  photosUpload(MAX_CHECK_IN_PHOTOS),
  registerMulchingCheckIn,
);

router.get(
  "/practices/:areaId/organic-amendments/:practiceId/check-ins",
  authMiddleware,
  getOrganicAmendmentsCheckInListByPracticeId,
);

router.post(
  "/practices/:areaId/organic-amendments/:practiceId/check-ins",
  authMiddleware,
  photosUpload(MAX_CHECK_IN_PHOTOS),
  registerOrganicAmendmentsCheckIn,
);

export default router;
