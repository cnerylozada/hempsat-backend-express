import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { supabaseClient } from "../../libs/supabase";
import { uploadFilesToFolder } from "../../libs/storage";
import { createPracticeClosureSchema } from "./schemas";

const CHECK_INS_PHOTOS_BUCKET = "check_ins_photos";

// Finishes a practice of any type. Photos go to check_ins_photos/{userId}/{checkInId}/ (the closing
// check-in); then the closing check-in, the closure and practices.finished_at are written atomically.
export const createPracticeClosure = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const areaId = req.params.areaId as string;
  const practiceId = req.params.practiceId as string;

  const result = createPracticeClosureSchema.safeParse(req.body);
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
      .select("id, finished_at")
      .eq("id", practiceId)
      .eq("area_id", areaId)
      .maybeSingle();

    if (!practice) {
      res.status(404).json({ error: "Practice not found in this area" });
      return;
    }
    if (practice.finished_at) {
      res.status(409).json({ error: "This practice is finished" });
      return;
    }

    // upload first, so a check-in never exists without its photos
    const checkInId = randomUUID();

    const photosUploaded = await uploadFilesToFolder(
      supabase,
      CHECK_INS_PHOTOS_BUCKET,
      `${req.userId}/${checkInId}`,
      files,
    );
    if (!photosUploaded) {
      res.status(500).json({ error: "Failed to upload photos" });
      return;
    }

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
      // P0001: finished, dates in the future / before the last check-in or the start
      if (error.code === "P0001") {
        const finished = error.message.includes("is finished");
        res
          .status(finished ? 409 : 400)
          .json({ error: finished ? "This practice is finished" : error.message });
        return;
      }
      res.status(500).json({ error: "Failed to finish the practice" });
      return;
    }

    res.status(201).json({ id: practiceId, finished_at: form.finishedAt });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
