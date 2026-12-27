import { Router } from "express";
import {
  registerFarm,
  getFarmById,
  getMyFarmList,
} from "../controllers/farms.controller";
import { authMiddleware } from "../middlewares/auth.middleware";
import { titleDeedUploadMiddleware } from "../middlewares/title-deed.middleware";

const MAX_TITLE_DEED_FILES = 3;

const router = Router();

router.get("/farms", authMiddleware, getMyFarmList);
router.get("/farms/:id", authMiddleware, getFarmById);
router.post("/farms", authMiddleware, titleDeedUploadMiddleware(MAX_TITLE_DEED_FILES), registerFarm);

export default router;
