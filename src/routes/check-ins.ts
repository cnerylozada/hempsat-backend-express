import { Router } from "express";
import {
  createMulchingCheckIn,
  getMulchingCheckInListByPracticeId,
} from "../controllers/check-ins/mulching/mulching.controller";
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

export default router;
