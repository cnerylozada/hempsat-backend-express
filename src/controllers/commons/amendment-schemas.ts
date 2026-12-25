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
