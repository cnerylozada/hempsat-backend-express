import { z } from "zod";

// Schemas shared by the start (practices) and check-in forms of every practice type.

// multipart/form-data sends every field as a string, so sub-forms arrive as JSON text
export const jsonField = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (typeof value === "string" ? JSON.parse(value) : value),
    schema,
  );

export const isoDatetime = z.iso.datetime({ offset: true });

export const coverageLevel = z.enum(["all", "about_half", "small_part"]);

// "Did any of these happen?" sub-forms. The check-in forms add a "When?" (`at`) to each one.
export const tillageSchema = z.object({
  times: z.number().int().min(1).max(3), // 3 = "3 or more"
  area: coverageLevel,
});

const fertilizerFields = {
  type: z.enum(["urea", "npk", "other"]),
  amountInKg: z.number().positive(),
  other: z.string().optional(),
};
export const withFertilizerRules = <
  T extends z.ZodType<{ type: string; other?: string | undefined }>,
>(
  schema: T,
) =>
  schema.refine((f) => (f.type === "other") === (f.other !== undefined), {
    message: "Product name (other) is required when the fertilizer is other, and only then",
    path: ["other"],
  });
export const fertilizerSchema = withFertilizerRules(z.object(fertilizerFields));

const burningFields = {
  material: z.enum(["crop_residue", "weeds_or_brush", "other"]),
  other: z.string().optional(),
  area: coverageLevel,
};
export const withBurningRules = <
  T extends z.ZodType<{ material: string; other?: string | undefined }>,
>(
  schema: T,
) =>
  schema.refine((b) => (b.material === "other") === (b.other !== undefined), {
    message: "Say what was burned (other) when the material is other, and only then",
    path: ["other"],
  });
export const burningSchema = withBurningRules(z.object(burningFields));

export const tillageWithDateSchema = tillageSchema.extend({ at: isoDatetime });
export const fertilizerWithDateSchema = withFertilizerRules(
  z.object({ ...fertilizerFields, at: isoDatetime }),
);
export const burningWithDateSchema = withBurningRules(
  z.object({ ...burningFields, at: isoDatetime }),
);
