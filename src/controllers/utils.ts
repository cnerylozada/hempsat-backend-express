import { z } from "zod";

// Helpers used to build the schemas: field parsers and "required only when" rules.

// For result.error.flatten(): errors inside a sub-form also name the inner field ("tillage.times: ...")
export const issueMessage = ({ path, message }: z.core.$ZodIssue) =>
  path.length > 1 ? `${path.join(".")}: ${message}` : message;

// multipart/form-data sends every field as a string, so JSON fields arrive as text
export const jsonField = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value, ctx) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      ctx.addIssue({ code: "custom", message: "Invalid JSON" });
      return z.NEVER;
    }
  }, schema);

// Every date the farmer reports is something that already happened, so it can't be in the future
export const pastDatetime = z.iso
  .datetime({ offset: true, abort: true })
  .refine((value) => Date.parse(value) <= Date.now(), {
    message: "The date can't be in the future",
  });

// Nothing can happen after the day being reported. Keys are the field paths ("tillage.at").
export const addNotAfterRules = (
  dates: Record<string, string | undefined>,
  limit: string,
  limitName: string,
  ctx: z.RefinementCtx,
) => {
  for (const [field, at] of Object.entries(dates)) {
    if (at && Date.parse(at) > Date.parse(limit)) {
      ctx.addIssue({
        code: "custom",
        message: `Can't be after ${limitName}`,
        path: field.split("."),
      });
    }
  }
};

// A follow-up field is required when its option is picked, and rejected otherwise
const requiredOnlyWhen = (
  picked: boolean,
  value: string | undefined,
  field: string,
  message: string,
  ctx: z.RefinementCtx,
) => {
  if (picked !== (value !== undefined)) {
    ctx.addIssue({ code: "custom", message, path: [field] });
  }
};

export const addFertilizerRules = (
  f: { type: string; other?: string | undefined },
  ctx: z.RefinementCtx,
) => {
  requiredOnlyWhen(f.type === "other", f.other, "other",
    "Product name (other) is required when the fertilizer is other, and only then", ctx);
};

export const addBurningRules = (
  b: { material: string; other?: string | undefined },
  ctx: z.RefinementCtx,
) => {
  requiredOnlyWhen(b.material === "other", b.other, "other",
    "Say what was burned (other) when the material is other, and only then", ctx);
};

type MulchShape = {
  material?: string | undefined;
  materialOther?: string | undefined;
  source?: string | undefined;
  sourceDescription?: string | undefined;
};

export const addMulchRules = (m: MulchShape, ctx: z.RefinementCtx) => {
  requiredOnlyWhen(m.material === "other", m.materialOther, "materialOther",
    "materialOther is required when the material is other, and only then", ctx);
  requiredOnlyWhen(m.source === "brought_in", m.sourceDescription, "sourceDescription",
    "sourceDescription is required when the mulch was brought in, and only then", ctx);
};

type AmendmentShape = {
  amendmentType?: string | undefined;
  amendmentOther?: string | undefined;
  manureAnimal?: string | undefined;
  manureAnimalOther?: string | undefined;
  source?: string | undefined;
  sourceDescription?: string | undefined;
};

export const addAmendmentRules = (a: AmendmentShape, ctx: z.RefinementCtx) => {
  requiredOnlyWhen(a.amendmentType === "other", a.amendmentOther, "amendmentOther",
    "amendmentOther is required when the amendment is other, and only then", ctx);
  requiredOnlyWhen(a.amendmentType === "manure", a.manureAnimal, "manureAnimal",
    "manureAnimal is required when the amendment is manure, and only then", ctx);
  requiredOnlyWhen(a.manureAnimal === "other", a.manureAnimalOther, "manureAnimalOther",
    "manureAnimalOther is required when the animal is other, and only then", ctx);
  requiredOnlyWhen(a.source === "brought_in", a.sourceDescription, "sourceDescription",
    "sourceDescription is required when it was brought in, and only then", ctx);
};

type CoverCropShape = {
  species: string[];
  speciesOther?: string | undefined;
  sowingPattern: string;
  plantedAt?: string | undefined;
};

export const addCoverCropRules = (c: CoverCropShape, ctx: z.RefinementCtx) => {
  requiredOnlyWhen(c.species.includes("other_legume") || c.species.includes("other"), c.speciesOther, "speciesOther",
    "speciesOther is required when the species include other_legume or other, and only then", ctx);
  if (c.sowingPattern === "with_main_crop" && !c.plantedAt) {
    ctx.addIssue({
      code: "custom",
      message: "plantedAt is required when the cover crop was sown with the main crop",
      path: ["plantedAt"],
    });
  }
};
