import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { supabaseClient } from "../../../libs/supabase";
import { uploadFilesToFolder } from "../../../libs/storage";
import { createOrganicAmendmentsCheckInSchema } from "./schemas";

const CHECK_INS_PHOTOS_BUCKET = "check_ins_photos";

// Check-ins timeline of the Practice panel: { id, checked_at, added, coverage }, newest first, not
// paginated ("Check-in N" = list.length - index). added and coverage are null together: nothing was
// added since the last check-in. Same shape as mulching (added + the state).
export const getOrganicAmendmentsCheckInListByPracticeId = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const areaId = req.params.areaId as string;
    const practiceId = req.params.practiceId as string;

    // queried from the child side: many-to-one embeds as an object. The inner joins make a practice
    // that isn't in this area (or isn't compost & manure) return nothing.
    const { data, error } = await supabaseClient(req.token!)
      .from("organic_amendments_check_ins")
      .select(
        `amendment_added_at, amendment_type, amendment_other, manure_animal, manure_animal_other,
         amendment_amount_in_kg, coverage,
         check_ins!inner (id, checked_at, created_at, practices!inner (area_id))`,
      )
      .eq("check_ins.practice_id", practiceId)
      .eq("check_ins.practices.area_id", areaId);

    if (error) {
      res.status(500).json({ error: "Failed to fetch check-ins" });
      return;
    }

    const checkIns = data
      .map(({ check_ins: checkIn, ...amendment }) => ({ checkIn, amendment }))
      .sort(
        (a, b) =>
          b.checkIn.checked_at.localeCompare(a.checkIn.checked_at) ||
          b.checkIn.created_at.localeCompare(a.checkIn.created_at),
      )
      .map(({ checkIn, amendment }) => ({
        id: checkIn.id,
        checked_at: checkIn.checked_at,
        // the added columns are filled together, so one of them tells if anything was added
        added:
          amendment.amendment_added_at === null
            ? null
            : {
                amount_in_kg: amendment.amendment_amount_in_kg,
                amendment_type: amendment.amendment_type,
                amendment_other: amendment.amendment_other,
                manure_animal: amendment.manure_animal,
                manure_animal_other: amendment.manure_animal_other,
              },
        coverage: amendment.coverage, // all | about_half | small_part | null (nothing added)
      }));

    res.json(checkIns);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

// Photos are uploaded first to check_ins_photos/{userId}/{checkInId}/, then `check_ins` +
// `organic_amendments_check_ins` are inserted atomically by the DB function.
export const createOrganicAmendmentsCheckIn = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const areaId = req.params.areaId as string;
  const practiceId = req.params.practiceId as string;

  const result = createOrganicAmendmentsCheckInSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: result.error.flatten((issue) => issue.message).fieldErrors,
    });
    return;
  }

  const files = req.files as Express.Multer.File[] | undefined;
  if (!files?.length) {
    res.status(400).json({ error: "At least 1 image is required in the \"photoList\" field" });
    return;
  }

  const { tillage, fertilizer, burning, ...form } = result.data;

  try {
    const supabase = supabaseClient(req.token!);

    // the practice must be a compost & manure practice of this area (RLS hides other users' practices)
    const { data: practice } = await supabase
      .from("organic_amendments_practices")
      .select("practice_id, practices!inner (area_id)")
      .eq("practice_id", practiceId)
      .eq("practices.area_id", areaId)
      .maybeSingle();

    if (!practice) {
      res.status(404).json({ error: "Compost & manure practice not found in this area" });
      return;
    }

    // upload first, so a check-in never exists without its photos; if the insert
    // fails afterwards, the photos are left in a folder no check-in points to
    const checkInId = randomUUID();

    const photosUploaded = await uploadFilesToFolder(
      supabase,
      CHECK_INS_PHOTOS_BUCKET,
      `${req.userId}/${checkInId}`,
      files,
    );
    if (!photosUploaded) {
      res.status(500).json({ error: "Failed to upload check-in photos" });
      return;
    }

    const { error: insertError } = await supabase.rpc(
      "create_organic_amendments_check_in",
      {
        p_check_in: {
          id: checkInId,
          practice_id: practiceId,
          checked_at: form.checkedAt,
          planted_at: form.plantedAt,
          tillage_at: tillage?.at,
          tillage_times: tillage?.times,
          tillage_area: tillage?.area,
          // same rule as the start: any tillage counts as conventional until reduced tillage can be evidenced
          tillage_practice: tillage ? "conventional" : "no_till",
          fertilizer_at: fertilizer?.at,
          fertilizer_type: fertilizer?.type,
          fertilizer_amount_in_kg: fertilizer?.amountInKg,
          fertilizer_other: fertilizer?.other,
          burn_at: burning?.at,
          burn_material: burning?.material,
          burn_material_other: burning?.other,
          burn_area: burning?.area,
        },
        p_amendment: {
          amendment_added_at: form.amendmentAddedAt,
          amendment_type: form.amendmentType,
          amendment_other: form.amendmentOther,
          manure_animal: form.manureAnimal,
          manure_animal_other: form.manureAnimalOther,
          moisture: form.moisture,
          source: form.source,
          source_description: form.sourceDescription,
          amendment_amount_in_kg: form.amendmentAmountInKg,
          coverage: form.coverage,
        },
      },
    );

    if (insertError) {
      // P0001: the check-in triggers (finished practice, before the start, already planted)
      if (insertError.code === "P0001") {
        const finished = insertError.message.includes("is finished");
        res
          .status(finished ? 409 : 400)
          .json({
            error: finished ? "This practice is finished" : insertError.message,
          });
        return;
      }
      res.status(500).json({ error: "Failed to save the check-in" });
      return;
    }

    res.status(201).json({ id: checkInId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
