import { Request, Response } from "express";
import { supabaseClient } from "../../../libs/supabase";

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
