import { z } from "zod";
import {
  burningWithDateSchema,
  coverageLevel,
  fertilizerWithDateSchema,
  tillageWithDateSchema,
} from "../../commons/land-schemas";
import { amendmentInputFields } from "../../commons/amendment-schemas";
import { addAmendmentRules, pastDatetime, jsonField } from "../../utils";

export const createOrganicAmendmentsCheckInSchema = z
  .object({
    checkedAt: pastDatetime,
    // "Did you apply more compost or manure?" (app asks Yes/No): filled = yes, all omitted = nothing applied
    amendmentAddedAt: pastDatetime.optional(),
    amendmentType: amendmentInputFields.amendmentType.optional(),
    amendmentOther: amendmentInputFields.amendmentOther,
    manureAnimal: amendmentInputFields.manureAnimal,
    manureAnimalOther: amendmentInputFields.manureAnimalOther,
    moisture: amendmentInputFields.moisture.optional(),
    source: amendmentInputFields.source.optional(),
    sourceDescription: amendmentInputFields.sourceDescription,
    amendmentAmountInKg: amendmentInputFields.amendmentAmountInKg.optional(),
    coverage: coverageLevel.optional(),
    // "Since your last check-in": the same questions in every practice's check-in
    plantedAt: pastDatetime.optional(),
    tillage: jsonField(tillageWithDateSchema).optional(),
    fertilizer: jsonField(fertilizerWithDateSchema).optional(),
    burning: jsonField(burningWithDateSchema).optional(),
  })
  .superRefine((c, ctx) => {
    const added = [
      c.amendmentAddedAt,
      c.amendmentType,
      c.moisture,
      c.source,
      c.amendmentAmountInKg,
      c.coverage,
    ];
    if (
      added.some((v) => v === undefined) &&
      added.some((v) => v !== undefined)
    ) {
      ctx.addIssue({
        code: "custom",
        message:
          "Send amendmentAddedAt, amendmentType, moisture, source, amendmentAmountInKg and coverage together, or none",
        path: ["amendmentAddedAt"],
      });
    }
    addAmendmentRules(c, ctx);
  })
  .superRefine((c, ctx) => {
    // nothing can be reported as happening after the day of the check-in; the error names the field
    const events: [string[], string | undefined][] = [
      [["plantedAt"], c.plantedAt],
      [["amendmentAddedAt"], c.amendmentAddedAt],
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
