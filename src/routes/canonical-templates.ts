import { Router } from "express";
import { getCanonicalTemplate } from "../controllers/canonical-templates.controller";

const router = Router();

router.get("/canonical-templates/:tableName", getCanonicalTemplate);

export default router;
