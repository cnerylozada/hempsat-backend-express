import { z } from "zod";
import {
  cropSchema,
  burningSchema,
  burningWithDateSchema,
  fertilizerSchema,
  fertilizerWithDateSchema,
  tillageSchema,
  tillageWithDateSchema,
} from "../commons/land-schemas";
import { pastDatetime, jsonField } from "../utils";

export const baselineFields = {
  crop: cropSchema,
  plantedAt: pastDatetime.optional(),
  tillage: jsonField(tillageSchema).optional(),
  fertilizer: jsonField(fertilizerSchema).optional(),
  burning: jsonField(burningSchema).optional(),
};

// Same screen for every practice type: "How it ended" + "Since your last check-in" (+ photos).
// Planting isn't asked: the practice is ending.
export const createPracticeClosureSchema = z
  .object({
    finishedAt: pastDatetime, // also the date of the closing check-in
    endReason: z.enum([
      "season_finished",
      "crop_failed",
      "switching",
      "cannot_continue",
    ]),
    // "Did you harvest?": filled = yes, both omitted = no
    harvestAt: pastDatetime.optional(),
    harvestAmountInKg: z.coerce.number().positive().optional(),
    tillage: jsonField(tillageWithDateSchema).optional(),
    fertilizer: jsonField(fertilizerWithDateSchema).optional(),
    burning: jsonField(burningWithDateSchema).optional(),
  })
  .superRefine((c, ctx) => {
    if ((c.harvestAt === undefined) !== (c.harvestAmountInKg === undefined)) {
      ctx.addIssue({
        code: "custom",
        message: "Send harvestAt and harvestAmountInKg together, or none",
        path: ["harvestAt"],
      });
    }
    const events: [string[], string | undefined][] = [
      [["harvestAt"], c.harvestAt],
      [["tillage", "at"], c.tillage?.at],
      [["fertilizer", "at"], c.fertilizer?.at],
      [["burning", "at"], c.burning?.at],
    ];
    for (const [path, at] of events) {
      if (at && Date.parse(at) > Date.parse(c.finishedAt)) {
        ctx.addIssue({
          code: "custom",
          message: `${path.join(".")} can't be after the end date (finishedAt)`,
          path,
        });
      }
    }
  });
