import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { supabaseClient } from "../../libs/supabase";
import { getSignedUrlsInFolder, uploadFilesToFolder } from "../../libs/storage";
import { updateSignatureSchema } from "../commons/signature-schemas";
import { registerPracticeClosureSchema } from "./schemas";

const CHECK_INS_PHOTOS_BUCKET = "check_ins_photos";

// Exactly the fields of the "practice_closures" canonical template (same order): what the frontend
// hashes. The root is the closing check-in; the closure is its child. The POST and the GET both return
// these + photoList, so a verify rebuilds the same hash.
const CLOSURE_CANONICAL_FIELDS =
  "id, practice_id, checked_at, tillage_at, tillage_times, tillage_area, tillage_practice, fertilizer_at, fertilizer_type, fertilizer_other, fertilizer_amount_in_kg, burn_at, burn_material, burn_material_other, burn_area, practice_closures!inner (id, practice_id, end_reason, harvest_at, harvest_amount_in_kg)";

// The closure of a practice of any type, to verify it: same response as registerPracticeClosure.
export const getPracticeClosure = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const areaId = req.params.areaId as string;
  const practiceId = req.params.practiceId as string;

  try {
    const supabase = supabaseClient(req.token!);

    // !inner: only the closing check-in has a closure
    const { data, error } = await supabase
      .from("check_ins")
      .select(`${CLOSURE_CANONICAL_FIELDS}, practices!inner (area_id)` as const)
      .eq("practice_id", practiceId)
      .eq("practices.area_id", areaId)
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: "Failed to fetch the closure" });
      return;
    }
    if (!data) {
      res.status(404).json({ error: "Closure not found" });
      return;
    }

    const { practices, ...checkIn } = data; // practices: only for the area filter
    const photoList = await getSignedUrlsInFolder(
      supabase,
      CHECK_INS_PHOTOS_BUCKET,
      `${req.userId}/${checkIn.id}`,
    );

    res.json({
      ...checkIn,
      practice_closures: [checkIn.practice_closures],
      photoList,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

// Finishes a practice of any type. Photos go to check_ins_photos/{userId}/{checkInId}/ (the closing
// check-in); then the closing check-in, the closure and practices.finished_at are written atomically.
export const registerPracticeClosure = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const areaId = req.params.areaId as string;
  const practiceId = req.params.practiceId as string;

  const result = registerPracticeClosureSchema.safeParse(req.body);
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

    const { data: practice } = await supabase
      .from("practices")
      .select("id")
      .eq("id", practiceId)
      .eq("area_id", areaId)
      .is("finished_at", null)
      .maybeSingle();

    if (!practice) {
      res.status(404).json({ error: "Practice not found or already finished" });
      return;
    }

    // upload first, so a check-in never exists without its photos
    const checkInId = randomUUID();

    await uploadFilesToFolder(
      supabase,
      CHECK_INS_PHOTOS_BUCKET,
      `${req.userId}/${checkInId}`,
      files,
    );

    const photoList = await getSignedUrlsInFolder(
      supabase,
      CHECK_INS_PHOTOS_BUCKET,
      `${req.userId}/${checkInId}`,
    );

    const { error } = await supabase.rpc("create_practice_closure", {
      p_check_in: {
        id: checkInId,
        practice_id: practiceId,
        checked_at: form.finishedAt,
        tillage_at: tillage?.at,
        tillage_times: tillage?.times,
        tillage_area: tillage?.area,
        // same rule as the start: any tillage counts as conventional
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
      p_closure: {
        end_reason: form.endReason,
        harvest_at: form.harvestAt,
        harvest_amount_in_kg: form.harvestAmountInKg,
      },
    });

    if (error) {
      if (error.code === "P0002") {
        res.status(404).json({ error: "Practice not found in this area" });
        return;
      }
      // P0001: dates that don't fit the practice (before the start, the last check-in or the planting)
      if (error.code === "P0001") {
        res.status(400).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: "Failed to finish the practice" });
      return;
    }

    const { data: checkIn, error: selectError } = await supabase
      .from("check_ins")
      .select(CLOSURE_CANONICAL_FIELDS)
      .eq("id", checkInId)
      .single();

    if (selectError) {
      res.status(500).json({ error: "Practice finished, but failed to fetch its closure" });
      return;
    }

    // same response as getPracticeClosure, as stored: the frontend hashes it with the "practice_closures" canonical template (children are
    // lists), records it on chain, then sends the tx hash to updatePracticeClosureSignature
    res.status(201).json({
      ...checkIn,
      practice_closures: [checkIn.practice_closures],
      photoList,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

// Last step of finishing a practice: stores the hash of the tx that recorded its canonical hash on chain,
// in the closing check-in (the template's root). Set once; the backend doesn't check the tx.
export const updatePracticeClosureSignature = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const areaId = req.params.areaId as string;
  const practiceId = req.params.practiceId as string;

  const result = updateSignatureSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: result.error.flatten((issue) => issue.message).fieldErrors,
    });
    return;
  }

  try {
    const { signature } = result.data;
    const supabase = supabaseClient(req.token!);

    const { data: closure } = await supabase
      .from("practice_closures")
      .select("check_in_id, practices!inner (area_id)")
      .eq("practice_id", practiceId)
      .eq("practices.area_id", areaId)
      .maybeSingle();

    if (!closure) {
      res.status(404).json({ error: "Closure not found" });
      return;
    }

    // RLS only lets the owner update an unsigned check-in, so no row back = already signed
    const { data: checkIn } = await supabase
      .from("check_ins")
      .update({ signature })
      .eq("id", closure.check_in_id)
      .select("id")
      .maybeSingle();

    if (!checkIn) {
      res.status(404).json({ error: "Closure not found or already signed" });
      return;
    }

    res.status(204).send();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
