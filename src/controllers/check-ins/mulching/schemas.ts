import { z } from "zod";
import {
  burningWithDateSchema,
  coverageLevel,
  fertilizerWithDateSchema,
  tillageWithDateSchema,
} from "../../commons/land-schemas";
import { mulchInputFields } from "../../commons/mulching-schemas";
import { pastDatetime, jsonField } from "../../utils";

export const createMulchingCheckInSchema = z
  .object({
    checkedAt: pastDatetime,
    // How much of the area is covered now; omitted = none left (the mulch can be gone entirely, unlike the start)
    mulchRemaining: coverageLevel.optional(),
    // "Did you add more mulch?" (app asks Yes/No): filled = yes, all omitted = no mulch added
    mulchAddedAt: pastDatetime.optional(),
    material: mulchInputFields.material.optional(),
    materialOther: mulchInputFields.materialOther,
    materialState: mulchInputFields.materialState.optional(),
    source: mulchInputFields.source.optional(),
    sourceDescription: mulchInputFields.sourceDescription,
    mulchAmountInKg: mulchInputFields.mulchAmountInKg.optional(),
    // "Since your last check-in": the same questions in every practice's check-in
    plantedAt: pastDatetime.optional(),
    tillage: jsonField(tillageWithDateSchema).optional(),
    fertilizer: jsonField(fertilizerWithDateSchema).optional(),
    burning: jsonField(burningWithDateSchema).optional(),
  })
  .superRefine((c, ctx) => {
    const added = [
      c.mulchAddedAt,
      c.material,
      c.materialState,
      c.source,
      c.mulchAmountInKg,
    ];
    if (
      added.some((v) => v === undefined) &&
      added.some((v) => v !== undefined)
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "Send mulchAddedAt, material, materialState, source and mulchAmountInKg together, or none",
        path: ["mulchAddedAt"],
      });
    }
    if ((c.material === "other") !== (c.materialOther !== undefined)) {
      ctx.addIssue({
        code: "custom",
        message:
          "materialOther is required when the material is other, and only then",
        path: ["materialOther"],
      });
    }
    if ((c.source === "brought_in") !== (c.sourceDescription !== undefined)) {
      ctx.addIssue({
        code: "custom",
        message:
          "sourceDescription is required when the mulch was brought in, and only then",
        path: ["sourceDescription"],
      });
    }
  })
  .superRefine((c, ctx) => {
    // nothing can be reported as happening after the day of the check-in; the error names the field
    const events: [string[], string | undefined][] = [
      [["plantedAt"], c.plantedAt],
      [["mulchAddedAt"], c.mulchAddedAt],
      [["tillage", "at"], c.tillage?.at],
      [["fertilizer", "at"], c.fertilizer?.at],
      [["burning", "at"], c.burning?.at],
    ];
    for (const [path, at] of events) {
      if (at && Date.parse(at) > Date.parse(c.checkedAt)) {
        ctx.addIssue({
          code: "custom",
          message: `${path.join(".")} can't be after the check-in date (checkedAt)`,
          path,
        });
      }
    }
  });
