import { z } from "zod";

// Helpers used to build the schemas: field parsers and "required only when" rules.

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

export const withFertilizerRules = <
  T extends z.ZodType<{ type: string; other?: string | undefined }>,
>(
  schema: T,
) =>
  schema.refine((f) => (f.type === "other") === (f.other !== undefined), {
    message: "Product name (other) is required when the fertilizer is other, and only then",
    path: ["other"],
  });

export const withBurningRules = <
  T extends z.ZodType<{ material: string; other?: string | undefined }>,
>(
  schema: T,
) =>
  schema.refine((b) => (b.material === "other") === (b.other !== undefined), {
    message: "Say what was burned (other) when the material is other, and only then",
    path: ["other"],
  });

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

type AmendmentShape = {
  amendmentType?: string | undefined;
  amendmentOther?: string | undefined;
  manureAnimal?: string | undefined;
  manureAnimalOther?: string | undefined;
  source?: string | undefined;
  sourceDescription?: string | undefined;
};

// "iff" rules: a follow-up field is required when its option is picked, and rejected otherwise
export const addAmendmentRules = (a: AmendmentShape, ctx: z.RefinementCtx) => {
  const iff = (on: boolean, value: unknown, path: string, message: string) => {
    if (on !== (value !== undefined)) {
      ctx.addIssue({ code: "custom", message, path: [path] });
    }
  };
  iff(a.amendmentType === "other", a.amendmentOther, "amendmentOther",
    "amendmentOther is required when the amendment is other, and only then");
  iff(a.amendmentType === "manure", a.manureAnimal, "manureAnimal",
    "manureAnimal is required when the amendment is manure, and only then");
  iff(a.manureAnimal === "other", a.manureAnimalOther, "manureAnimalOther",
    "manureAnimalOther is required when the animal is other, and only then");
  iff(a.source === "brought_in", a.sourceDescription, "sourceDescription",
    "sourceDescription is required when it was brought in, and only then");
};
