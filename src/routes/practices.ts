import { Router } from "express";
import { getPracticeListByAreaId } from "../controllers/practices/practices.controller";
import { createPracticeClosure } from "../controllers/practices/closure.controller";
import {
  createMulchingPractice,
  getMulchingPracticeById,
} from "../controllers/practices/mulching/mulching.controller";
import {
  createOrganicAmendmentsPractice,
  getOrganicAmendmentsPracticeById,
} from "../controllers/practices/organic-amendments/organic-amendments.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { photosUpload } from "../libs/multer";

const router = Router();

router.get("/practices/:areaId", authMiddleware, getPracticeListByAreaId);
router.get(
  "/practices/:areaId/mulching/:practiceId",
  authMiddleware,
  getMulchingPracticeById,
);
router.post(
  "/practices/:areaId/mulching",
  authMiddleware,
  photosUpload(),
  createMulchingPractice,
);

router.get(
  "/practices/:areaId/organic-amendments/:practiceId",
  authMiddleware,
  getOrganicAmendmentsPracticeById,
);
router.post(
  "/practices/:areaId/organic-amendments",
  authMiddleware,
  photosUpload(),
  createOrganicAmendmentsPractice,
);

// same screen for every practice type
router.post(
  "/practices/:areaId/:practiceId/closure",
  authMiddleware,
  photosUpload(),
  createPracticeClosure,
);

export default router;
