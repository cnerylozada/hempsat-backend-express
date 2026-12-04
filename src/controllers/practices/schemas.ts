import { z } from "zod";
import { cropSchema } from "../utils";
import {
  burningSchema,
  fertilizerSchema,
  isoDatetime,
  jsonField,
  tillageSchema,
} from "../commons/schemas";

export const baselineFields = {
  crop: cropSchema,
  plantedAt: isoDatetime.optional(),
  tillage: jsonField(tillageSchema).optional(),
  fertilizer: jsonField(fertilizerSchema).optional(),
  burning: jsonField(burningSchema).optional(),
};
