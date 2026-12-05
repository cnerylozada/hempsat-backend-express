import { z } from "zod";

// The mulch itself: asked when a mulching practice starts and again when more mulch is added in a check-in.
export const mulchInputFields = {
  material: z.enum([
    "crop_residue",
    "straw_or_hay",
    "leaves_and_cuttings",
    "other",
  ]),
  materialOther: z.string().optional(),
  materialState: z.enum(["fresh_green", "dry"]),
  source: z.enum(["this_farm", "brought_in"]),
  sourceDescription: z.string().optional(),
  mulchAmountInKg: z.coerce.number().positive(),
};

export const withMulchInputRules = <
  T extends z.ZodType<{
    material: string;
    materialOther?: string | undefined;
    source: string;
    sourceDescription?: string | undefined;
  }>,
>(
  schema: T,
) =>
  schema
    .refine((m) => (m.material === "other") === (m.materialOther !== undefined), {
      message: "materialOther is required when the material is other, and only then",
      path: ["materialOther"],
    })
    .refine((m) => (m.source === "brought_in") === (m.sourceDescription !== undefined), {
      message: "sourceDescription is required when the mulch was brought in, and only then",
      path: ["sourceDescription"],
    });
