import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { supabaseClient } from "../../../libs/supabase";
import { uploadFilesToFolder } from "../../../libs/storage";
import { createMulchingCheckInSchema } from "./schemas";

const CHECK_INS_PHOTOS_BUCKET = "check_ins_photos";

// Check-ins timeline of the Practice panel: { id, checked_at, added, mulch_remaining }, newest first, not
// paginated ("Check-in N" = list.length - index). added = null: "No mulch added"; mulch_remaining = null: none left.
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
        mulch_remaining: mulching.mulch_remaining, // all | about_half | small_part | null (none left)
      }));

    res.json(checkIns);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

// Photos are uploaded first to check_ins_photos/{userId}/{checkInId}/, then `check_ins` + `mulching_check_ins`
// are inserted atomically by the DB function.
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
    res.status(400).json({ error: "At least 1 image is required in the \"photoList\" field" });
    return;
  }

  const { tillage, fertilizer, burning, ...form } = result.data;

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
      res.status(404).json({ error: "Mulching practice not found in this area" });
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
      "create_mulching_check_in",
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
        p_mulching: {
          mulch_remaining: form.mulchRemaining,
          mulch_added_at: form.mulchAddedAt,
          material: form.material,
          material_other: form.materialOther,
          material_state: form.materialState,
          source: form.source,
          source_description: form.sourceDescription,
          mulch_amount_in_kg: form.mulchAmountInKg,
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
