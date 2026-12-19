import { z } from "zod";
import { boundariesSchema, cropSchema } from "../utils";
import { coverageLevel } from "../commons/schemas";

export const addNewAreaInFarmSchema = z
  .object({
    name: z.string().min(10),
    description: z.string().min(30),
    crop: cropSchema,
    monthsUnderPractice: z.coerce.number().int(),
    boundaries: boundariesSchema,
    // tillage in a normal year: 0 = none (then no tillageArea), 3 = "3 or more"
    tillageTimes: z.coerce.number().int().min(0).max(3),
    tillageArea: coverageLevel.optional(),
    // baseline history (~3 years before joining)
    irrigated: z.stringbool(), // multipart sends "true" / "false"
    residueManagement: z.enum(["burned", "removed", "left_on_soil", "plowed_in"]),
    // chemical fertilizer sub-form (app asks Yes/No): all omitted = not used
    fertilizerType: z.enum(["urea", "npk", "other"]).optional(),
    fertilizerYearlyAmountInKg: z.coerce.number().positive().optional(), // kg in a normal year
    fertilizerOther: z.string().optional(),
    addedAmendments: z.stringbool(), // usually added compost or manure
    grewCoverCrops: z.stringbool(), // usually grew a cover crop or beans
  })
  .superRefine((area, ctx) => {
    if ((area.tillageTimes > 0) !== (area.tillageArea !== undefined)) {
      ctx.addIssue({
        code: "custom",
        message: "tillageArea is required when tillageTimes is above 0, and only then",
        path: ["tillageArea"],
      });
    }
    if ((area.fertilizerType === undefined) !== (area.fertilizerYearlyAmountInKg === undefined)) {
      ctx.addIssue({
        code: "custom",
        message: "Send fertilizerType and fertilizerYearlyAmountInKg together, or neither",
        path: ["fertilizerYearlyAmountInKg"],
      });
    }
    if ((area.fertilizerType === "other") !== (area.fertilizerOther !== undefined)) {
      ctx.addIssue({
        code: "custom",
        message: "fertilizerOther is required when the fertilizer is other, and only then",
        path: ["fertilizerOther"],
      });
    }
  });

// the hash of the tx that recorded the area's canonical hash on chain
export const updateAreaSignatureSchema = z.object({
  signature: z
    .string()
    .regex(/^0x[0-9a-fA-F]{64}$/, "Must be a transaction hash (0x + 64 hex characters)")
    .transform((signature) => signature.toLowerCase()),
});
