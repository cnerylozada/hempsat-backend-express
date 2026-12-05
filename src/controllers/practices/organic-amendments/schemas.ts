import { z } from "zod";
import { baselineFields } from "../schemas";
import { coverageLevel, isoDatetime } from "../../commons/schemas";
import {
  addAmendmentRules,
  amendmentInputFields,
} from "../../commons/amendment-schemas";

export const createOrganicAmendmentsPracticeSchema = z
  .object({
    ...baselineFields,
    startedAt: isoDatetime, // date applied
    ...amendmentInputFields,
    coverage: coverageLevel,
  })
  .superRefine(addAmendmentRules);
