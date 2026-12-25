import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { supabaseClient } from "../../libs/supabase";
import { getSignedUrlsInFolder, uploadFilesToFolder } from "../../libs/storage";
import { registerAreaSchema, updateAreaSignatureSchema } from "./schemas";

const AREAS_BASELINE_PHOTOS_BUCKET = "areas_baseline_photos";

// Exactly the fields of the "areas" canonical template (same order): what the frontend
// hashes. The POST and the GET both return these + photoList, so a verify rebuilds the same hash.
const AREA_CANONICAL_FIELDS =
  "id, farm_id, name, description, boundaries, crop, tillage_times, tillage_area, tillage_practice, months_under_practice, irrigated, residue_management, fertilizer_type, fertilizer_other, fertilizer_yearly_amount_in_kg, added_amendments, grew_cover_crops";

export const getAreaListByFarmId = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const farmId = req.params.farmId as string;

    const { data: areas, error } = await supabaseClient(req.token!)
      .from("areas")
      .select("id, name, description, boundaries, created_at")
      .eq("farm_id", farmId)
      .order("created_at", { ascending: false });

    if (error) {
      res.status(500).json({ error: "Failed to fetch areas" });
      return;
    }

    res.json(areas);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

export const getAreaById = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const farmId = req.params.farmId as string;
    const areaId = req.params.areaId as string;

    const supabase = supabaseClient(req.token!);

    const { data: area, error } = await supabase
      .from("areas")
      .select(AREA_CANONICAL_FIELDS)
      .eq("farm_id", farmId)
      .eq("id", areaId)
      .single();

    if (error || !area) {
      res.status(404).json({ error: "Area not found" });
      return;
    }

    const photoList = await getSignedUrlsInFolder(
      supabase,
      AREAS_BASELINE_PHOTOS_BUCKET,
      `${req.userId}/${areaId}`,
    );

    res.json({ ...area, photoList });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

export const registerArea = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const farmId = req.params.farmId as string;

  const result = registerAreaSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: result.error.flatten((issue) => issue.message).fieldErrors,
    });
    return;
  }

  const {
    name,
    boundaries,
    description,
    tillageTimes,
    tillageArea,
    crop,
    monthsUnderPractice,
    residueManagement,
    fertilizerType,
    fertilizerOther,
    fertilizerYearlyAmountInKg,
    addedAmendments,
    grewCoverCrops,
    irrigated,
  } = result.data;
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files?.length) {
    res.status(400).json({ error: "At least 1 image is required in the \"photoList\" field" });
    return;
  }

  try {
    const supabase = supabaseClient(req.token!);

    // upload first, so an area never exists without its photos; if the insert
    // fails afterwards, the photos are left in a folder no area points to
    const areaId = randomUUID();

    const photosUploaded = await uploadFilesToFolder(
      supabase,
      AREAS_BASELINE_PHOTOS_BUCKET,
      `${req.userId}/${areaId}`,
      files,
    );
    if (!photosUploaded) {
      res.status(500).json({ error: "Failed to upload area photos" });
      return;
    }

    const photoList = await getSignedUrlsInFolder(
      supabase,
      AREAS_BASELINE_PHOTOS_BUCKET,
      `${req.userId}/${areaId}`,
    );

    const { data: area, error: insertError } = await supabase
      .from("areas")
      .insert({
        id: areaId,
        name,
        boundaries,
        description,
        farm_id: farmId,
        tillage_times: tillageTimes, // 0 = none
        tillage_area: tillageArea,
        // calculated like practices: any tillage counts as conventional
        tillage_practice: tillageTimes > 0 ? "conventional" : "no_till",
        crop,
        months_under_practice: monthsUnderPractice,
        residue_management: residueManagement,
        fertilizer_type: fertilizerType,
        fertilizer_other: fertilizerOther,
        fertilizer_yearly_amount_in_kg: fertilizerYearlyAmountInKg,
        added_amendments: addedAmendments,
        grew_cover_crops: grewCoverCrops,
        irrigated,
      })
      .select(AREA_CANONICAL_FIELDS)
      .single();

    if (insertError || !area) {
      res.status(500).json({ error: "Failed to add area" });
      return;
    }

    // same response as getAreaById, as stored (jsonb and numeric normalized): the frontend hashes it with the
    // "areas" canonical template, records it on chain, then sends the tx hash to updateAreaSignature
    res.status(201).json({ ...area, photoList });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};

// Last step of creating an area: stores the hash of the tx that recorded its canonical hash on chain.
// Set once; the backend doesn't check the tx (anyone can verify it on chain from the row + photos).
export const updateAreaSignature = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const farmId = req.params.farmId as string;
  const areaId = req.params.areaId as string;

  const result = updateAreaSignatureSchema.safeParse(req.body);
  if (!result.success) {
    res.status(400).json({
      error: result.error.flatten((issue) => issue.message).fieldErrors,
    });
    return;
  }

  try {
    const { signature } = result.data;
    // RLS only lets the owner update an unsigned area, so no row back = not theirs or already signed
    const { data: area, error } = await supabaseClient(req.token!)
      .from("areas")
      .update({ signature })
      .eq("id", areaId)
      .eq("farm_id", farmId)
      .select("id")
      .maybeSingle();

    if (error) {
      res.status(500).json({ error: "Failed to update the area signature" });
      return;
    }
    if (!area) {
      res.status(404).json({ error: "Area not found or already signed" });
      return;
    }

    res.status(204).send();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
