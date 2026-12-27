import { z } from "zod";
import {
  burningWithDateSchema,
  coverageLevel,
  fertilizerWithDateSchema,
  tillageWithDateSchema,
} from "../../commons/land-schemas";
import { mulchInputFields } from "../../commons/mulching-schemas";
import {
  addMulchRules,
  addNotAfterRules,
  jsonField,
  pastDatetime,
} from "../../utils";

export const registerMulchingCheckInSchema = z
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
    addMulchRules(c, ctx);
    addNotAfterRules(
      {
        plantedAt: c.plantedAt,
        mulchAddedAt: c.mulchAddedAt,
        "tillage.at": c.tillage?.at,
        "fertilizer.at": c.fertilizer?.at,
        "burning.at": c.burning?.at,
      },
      c.checkedAt,
      "the check-in date (checkedAt)",
      ctx,
    );
  });
