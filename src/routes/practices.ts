import { Router } from "express";
import { getPracticeListByAreaId } from "../controllers/practices/practices.controller";
import {
  registerPracticeClosure,
  getPracticeClosure,
  updatePracticeClosureSignature,
} from "../controllers/practices/closure.controller";
import {
  registerMulchingPractice,
  getMulchingPracticeById,
} from "../controllers/practices/mulching/mulching.controller";
import {
  registerOrganicAmendmentsPractice,
  getOrganicAmendmentsPracticeById,
} from "../controllers/practices/organic-amendments/organic-amendments.controller";
import { registerCoverCropsPractice } from "../controllers/practices/cover-crops/cover-crops.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { photosUpload } from "../libs/multer";

const MAX_PRACTICE_PHOTOS = 4;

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
  photosUpload(MAX_PRACTICE_PHOTOS),
  registerMulchingPractice,
);

router.get(
  "/practices/:areaId/organic-amendments/:practiceId",
  authMiddleware,
  getOrganicAmendmentsPracticeById,
);
router.post(
  "/practices/:areaId/organic-amendments",
  authMiddleware,
  photosUpload(MAX_PRACTICE_PHOTOS),
  registerOrganicAmendmentsPractice,
);

router.post(
  "/practices/:areaId/cover-crops",
  authMiddleware,
  photosUpload(MAX_PRACTICE_PHOTOS),
  registerCoverCropsPractice,
);

router.get(
  "/practices/:areaId/:practiceId/closure",
  authMiddleware,
  getPracticeClosure,
);
router.post(
  "/practices/:areaId/:practiceId/closure",
  authMiddleware,
  photosUpload(MAX_PRACTICE_PHOTOS),
  registerPracticeClosure,
);
router.patch(
  "/practices/:areaId/:practiceId/closure/signature",
  authMiddleware,
  updatePracticeClosureSignature,
);

export default router;
