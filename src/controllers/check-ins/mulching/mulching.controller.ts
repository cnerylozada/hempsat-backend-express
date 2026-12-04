import { Request, Response } from "express";
import { supabaseClient } from "../../../libs/supabase";
import { uploadFilesToFolder } from "../../../libs/storage";
import { createMulchingCheckInSchema } from "./schemas";

const CHECK_INS_PHOTOS_BUCKET = "check_ins_photos";

// Check-ins section of the Practice panel. Every practice type answers with the same slots
// ({ id, checked_at, added, <one status key> }); only the content of `added` / the status key is its own.
// A key that is a single column keeps the column's name (`mulch_remaining`); grouped fields (`added`) get a key of their own.
// Newest first, not paginated: the app numbers them ("Check-in N" = list.length - index).
// added = null means "No mulch added".
export const getMulchingCheckInListByPracticeId = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const areaId = req.params.areaId as string;
    const practiceId = req.params.practiceId as string;

    // queried from the child side: many-to-one embeds as an object. The inner joins make a practice
    // that isn't in this area (or isn't mulching) return nothing.
    const { data, error } = await supabaseClient(req.token!)
      .from("mulching_check_ins")
      .select(
        `mulch_remaining, mulch_added_at, mulch_amount_in_kg, material, material_other,
         check_ins!inner (id, checked_at, created_at, practices!inner (area_id))`,
      )
      .eq("check_ins.practice_id", practiceId)
      .eq("check_ins.practices.area_id", areaId);

    if (error) {
      res.status(500).json({ error: "Failed to fetch check-ins" });
      return;
    }

    const checkIns = data
      .map(({ check_ins: checkIn, ...mulching }) => ({ checkIn, mulching }))
      .sort(
        (a, b) =>
          b.checkIn.checked_at.localeCompare(a.checkIn.checked_at) ||
          b.checkIn.created_at.localeCompare(a.checkIn.created_at),
      )
      .map(({ checkIn, mulching }) => ({
        id: checkIn.id,
        checked_at: checkIn.checked_at,
        // the added-mulch columns are filled together, so one of them tells if mulch was added
        added:
          mulching.mulch_added_at === null
            ? null
            : {
                amount_in_kg: mulching.mulch_amount_in_kg,
                material: mulching.material,
                material_other: mulching.material_other,
              },
        mulch_remaining: mulching.mulch_remaining, // all | about_half | small_part | none
      }));

    res.json(checkIns);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

// A check-in is the sub-flow after the practice's day zero: `check_ins` (shared answers) + `mulching_check_ins`
// are inserted atomically by the DB function, then the photos go to check_ins_photos/{userId}/{checkInId}/.
export const createMulchingCheckIn = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const areaId = req.params.areaId as string;
  const practiceId = req.params.practiceId as string;

  const result = createMulchingCheckInSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: result.error.flatten((issue) => issue.message).fieldErrors,
    });
    return;
  }

  const files = req.files as Express.Multer.File[] | undefined;
  if (!files?.length) {
    res.status(400).json({ error: "At least 1 image is required" });
    return;
  }

  const { added, tillage, fertilizer, burning, ...form } = result.data;

  try {
    const supabase = supabaseClient(req.token!);

    // the practice must be a mulching practice of this area (RLS hides other users' practices)
    const { data: practice } = await supabase
      .from("mulching_practices")
      .select("practice_id, practices!inner (area_id)")
      .eq("practice_id", practiceId)
      .eq("practices.area_id", areaId)
      .maybeSingle();

    if (!practice) {
      res.status(404).json({ error: "Practice not found" });
      return;
    }

    const { data: checkInId, error: insertError } = await supabase.rpc(
      "create_mulching_check_in",
      {
        p_check_in: {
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
        p_mulching: {
          mulch_remaining: form.mulchRemaining,
          mulch_added_at: added?.addedAt,
          material: added?.material,
          material_other: added?.materialOther,
          material_state: added?.materialState,
          source: added?.source,
          source_description: added?.sourceDescription,
          mulch_amount_in_kg: added?.mulchAmountInKg,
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

    res.status(201).json({ id: checkInId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
