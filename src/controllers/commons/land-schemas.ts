import { z } from "zod";
import {
  pastDatetime,
  jsonField,
  withBurningRules,
  withFertilizerRules,
} from "../utils";

// The land and what is done on it: shared by the farm, area, practice and check-in forms.

export const boundariesSchema = jsonField(
  z
    .array(
      z.object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      }),
    )
    .min(3),
);

// same list for areas.crop and practices.crop (text columns, validated here)
export const cropSchema = z.enum([
  "hemp",
  "maize",
  "beans",
  "potato",
  "quinoa",
  "coffee",
  "cacao",
  "fallow",
]);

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
export const fertilizerSchema = withFertilizerRules(z.object(fertilizerFields));

const burningFields = {
  material: z.enum(["crop_residue", "weeds_or_brush", "other"]),
  other: z.string().optional(),
  area: coverageLevel,
};
export const burningSchema = withBurningRules(z.object(burningFields));

export const tillageWithDateSchema = tillageSchema.extend({ at: pastDatetime });
export const fertilizerWithDateSchema = withFertilizerRules(
  z.object({ ...fertilizerFields, at: pastDatetime }),
);
export const burningWithDateSchema = withBurningRules(
  z.object({ ...burningFields, at: pastDatetime }),
);
