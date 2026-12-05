import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { supabaseClient } from "../../../libs/supabase";
import {
  getSignedUrlsInFolder,
  uploadFilesToFolder,
} from "../../../libs/storage";
import { PRACTICES_PHOTOS_BUCKET } from "../utils";
import { createMulchingPracticeSchema } from "./schemas";

export const getMulchingPracticeById = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const areaId = req.params.areaId as string;
    const practiceId = req.params.practiceId as string;

    const supabase = supabaseClient(req.token!);

    // queried from the child side: many-to-one embeds as an object, so `details` is not an array
    const { data, error } = await supabase
      .from("mulching_practices")
      .select(
        `material, material_other, mulch_amount_in_kg, coverage,
         practices!inner (id, type, crop, started_at, finished_at, tillage_practice)`,
      )
      .eq("practice_id", practiceId)
      .eq("practices.area_id", areaId)
      .single();

    if (error || !data) {
      res.status(404).json({ error: "Mulching practice not found in this area" });
      return;
    }

    const { practices: practice, ...details } = data;

    const photoList = await getSignedUrlsInFolder(
      supabase,
      PRACTICES_PHOTOS_BUCKET,
      `${req.userId}/${practiceId}`,
    );

    res.json({ ...practice, details, photoList });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

export const createMulchingPractice = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const areaId = req.params.areaId as string;

  const result = createMulchingPracticeSchema.safeParse(req.body);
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

    // upload first, so a practice never exists without its photos (it would also block
    // the area: one active practice); if the insert fails afterwards, the photos are
    // left in a folder no practice points to
    const practiceId = randomUUID();

    const photosUploaded = await uploadFilesToFolder(
      supabase,
      PRACTICES_PHOTOS_BUCKET,
      `${req.userId}/${practiceId}`,
      files,
    );
    if (!photosUploaded) {
      res.status(500).json({ error: "Failed to upload practice photos" });
      return;
    }

    // both rows are inserted in one transaction by the DB function
    const { error: insertError } = await supabase.rpc(
      "create_mulching_practice",
      {
        p_practice: {
          id: practiceId,
          area_id: areaId,
          crop: form.crop,
          planted_at: form.plantedAt,
          started_at: form.startedAt,
          tillage_times: tillage?.times,
          tillage_area: tillage?.area,
          // conservative: any tillage counts as conventional until reduced tillage can be evidenced
          tillage_practice: tillage ? "conventional" : "no_till",
          fertilizer_type: fertilizer?.type,
          fertilizer_amount_in_kg: fertilizer?.amountInKg,
          fertilizer_other: fertilizer?.other,
          burn_material: burning?.material,
          burn_material_other: burning?.other,
          burn_area: burning?.area,
        },
        p_mulching: {
          material: form.material,
          material_other: form.materialOther,
          material_state: form.materialState,
          source: form.source,
          source_description: form.sourceDescription,
          mulch_amount_in_kg: form.mulchAmountInKg,
          coverage: form.coverage,
        },
      },
    );

    if (insertError) {
      // 23505: one_active_practice_per_area
      if (insertError.code === "23505") {
        res
          .status(409)
          .json({ error: "This area already has an active practice" });
        return;
      }
      res.status(500).json({ error: "Failed to start mulching practice" });
      return;
    }

    res.status(201).json({ id: practiceId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
