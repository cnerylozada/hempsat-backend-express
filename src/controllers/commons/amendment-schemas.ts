import { z } from "zod";

// The compost or manure itself: asked when the practice starts and again when more is applied in a check-in.
export const amendmentInputFields = {
  amendmentType: z.enum(["compost", "manure", "other"]),
  amendmentOther: z.string().optional(),
  manureAnimal: z
    .enum(["cattle", "poultry", "pigs", "sheep_or_goats", "other"])
    .optional(), // only for manure
  manureAnimalOther: z.string().optional(),
  moisture: z.enum(["wet", "dry"]),
  source: z.enum(["this_farm", "brought_in"]),
  sourceDescription: z.string().optional(),
  amendmentAmountInKg: z.coerce.number().positive(),
};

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
