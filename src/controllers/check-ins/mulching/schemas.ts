import { z } from "zod";
import {
  burningWithDateSchema,
  fertilizerWithDateSchema,
  isoDatetime,
  jsonField,
  tillageWithDateSchema,
} from "../../commons/schemas";
import {
  mulchInputFields,
  withMulchInputRules,
} from "../../commons/mulching-schemas";

// "Did you add more mulch?" sub-form: filled = added, omitted = no mulch added
const addedMulchSchema = withMulchInputRules(
  z.object({ addedAt: isoDatetime, ...mulchInputFields }),
);

export const createMulchingCheckInSchema = z
  .object({
    checkedAt: isoDatetime,
    // How much of the area is covered now; unlike the start, the mulch can be gone entirely
    mulchRemaining: z.enum(["all", "about_half", "small_part", "none"]),
    added: jsonField(addedMulchSchema).optional(),
    // "Since your last check-in": the same questions in every practice's check-in
    plantedAt: isoDatetime.optional(),
    tillage: jsonField(tillageWithDateSchema).optional(),
    fertilizer: jsonField(fertilizerWithDateSchema).optional(),
    burning: jsonField(burningWithDateSchema).optional(),
  })
  .refine(
    (c) =>
      [
        c.plantedAt,
        c.added?.addedAt,
        c.tillage?.at,
        c.fertilizer?.at,
        c.burning?.at,
      ].every((at) => !at || Date.parse(at) <= Date.parse(c.checkedAt)),
    {
      message: "Dates can't be after the check-in date",
      path: ["checkedAt"],
    },
  );
