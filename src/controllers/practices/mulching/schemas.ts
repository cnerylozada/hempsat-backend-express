import { z } from "zod";
import { baselineFields } from "../schemas";
import { coverageLevel } from "../../commons/land-schemas";
import { mulchInputFields } from "../../commons/mulching-schemas";
import { addMulchRules, pastDatetime } from "../../utils";

export const registerMulchingPracticeSchema = z
  .object({
    ...baselineFields,
    startedAt: pastDatetime,
    ...mulchInputFields,
    coverage: coverageLevel,
  })
  .superRefine(addMulchRules);
