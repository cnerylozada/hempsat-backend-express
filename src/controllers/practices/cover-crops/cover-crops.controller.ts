import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { supabaseClient } from "../../../libs/supabase";
import { uploadFilesToFolder } from "../../../libs/storage";
import { PRACTICES_PHOTOS_BUCKET } from "../utils";
import { registerCoverCropsPracticeSchema } from "./schemas";
import { issueMessage } from "../../utils";

export const registerCoverCropsPractice = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const areaId = req.params.areaId as string;

  const result = registerCoverCropsPracticeSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: result.error.flatten(issueMessage).fieldErrors,
    });
    return;
  }

  const files = req.files as Express.Multer.File[]; // at least 1, checked by photosUpload

  const { tillage, fertilizer, burning, ...form } = result.data;

  try {
    const supabase = supabaseClient(req.token!);

    // upload first, so a practice never exists without its photos (it would also block
    // the area: one active practice); if the insert fails afterwards, the photos are
    // left in a folder no practice points to
    const practiceId = randomUUID();

    await uploadFilesToFolder(
      supabase,
      PRACTICES_PHOTOS_BUCKET,
      `${req.userId}/${practiceId}`,
      files,
    );

    // both rows are inserted in one transaction by the DB function
    const { error } = await supabase.rpc(
      "create_cover_crops_practice",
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
        p_cover_crop: {
          species: form.species,
          species_other: form.speciesOther,
          sowing_pattern: form.sowingPattern,
          coverage: form.coverage,
        },
      },
    );

    if (error) {
      // 23505: one_active_practice_per_area
      if (error.code === "23505") {
        res
          .status(409)
          .json({ error: "This area already has an active practice" });
        return;
      }
      res.status(500).json({ error: error.message });
      return;
    }

    res.status(201).json({ id: practiceId });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
