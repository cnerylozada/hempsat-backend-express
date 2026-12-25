import { z } from "zod";
import { baselineFields } from "../schemas";
import { coverageLevel } from "../../commons/land-schemas";
import { mulchInputFields } from "../../commons/mulching-schemas";
import { isoDatetime, withMulchInputRules } from "../../utils";

export const createMulchingPracticeSchema = withMulchInputRules(
  z.object({
    ...baselineFields,
    startedAt: isoDatetime,
    ...mulchInputFields,
    coverage: coverageLevel,
  }),
);
