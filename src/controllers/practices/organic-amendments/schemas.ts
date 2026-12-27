import { z } from "zod";
import { baselineFields } from "../schemas";
import { coverageLevel } from "../../commons/land-schemas";
import { amendmentInputFields } from "../../commons/amendment-schemas";
import { addAmendmentRules, pastDatetime } from "../../utils";

export const registerOrganicAmendmentsPracticeSchema = z
  .object({
    ...baselineFields,
    startedAt: pastDatetime, // date applied
    ...amendmentInputFields,
    coverage: coverageLevel,
  })
  .superRefine(addAmendmentRules);
