import { z } from "zod";
import { baselineFields } from "../schemas";
import { coverageLevel } from "../../commons/land-schemas";
import { mulchInputFields } from "../../commons/mulching-schemas";
import { pastDatetime, withMulchInputRules } from "../../utils";

export const createMulchingPracticeSchema = withMulchInputRules(
  z.object({
    ...baselineFields,
    startedAt: pastDatetime,
    ...mulchInputFields,
    coverage: coverageLevel,
  }),
);
