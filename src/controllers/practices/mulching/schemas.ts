import { z } from "zod";
import { baselineFields } from "../schemas";
import { coverageLevel, isoDatetime } from "../../commons/schemas";
import {
  mulchInputFields,
  withMulchInputRules,
} from "../../commons/mulching-schemas";

export const createMulchingPracticeSchema = withMulchInputRules(
  z.object({
    ...baselineFields,
    startedAt: isoDatetime,
    ...mulchInputFields,
    coverage: coverageLevel,
  }),
);
