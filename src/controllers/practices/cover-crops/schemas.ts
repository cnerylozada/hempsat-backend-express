import { z } from "zod";
import { baselineFields } from "../schemas";
import { coverageLevel } from "../../commons/land-schemas";
import { coverCropInputFields } from "../../commons/cover-crop-schemas";
import { addCoverCropRules, pastDatetime } from "../../utils";

export const registerCoverCropsPracticeSchema = z
  .object({
    ...baselineFields, // crop is the main crop, not the cover crop
    startedAt: pastDatetime, // date sown
    ...coverCropInputFields,
    coverage: coverageLevel,
  })
  .superRefine(addCoverCropRules);
