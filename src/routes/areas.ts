import { Router } from "express";
import {
  registerArea,
  getAreaById,
  getAreaListByFarmId,
  updateAreaSignature,
} from "../controllers/areas/areas.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { photosUpload } from "../libs/multer";

const MAX_AREA_PHOTOS = 4;

const router = Router();

router.get("/areas/:farmId", authMiddleware, getAreaListByFarmId);
router.post(
  "/areas/:farmId",
  authMiddleware,
  photosUpload(MAX_AREA_PHOTOS),
  registerArea,
);
router.get("/areas/:farmId/:areaId", authMiddleware, getAreaById);
router.patch(
  "/areas/:farmId/:areaId/signature",
  authMiddleware,
  updateAreaSignature,
);

export default router;
