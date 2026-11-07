import { randomUUID } from "crypto";
import { Request, Response } from "express";
import { supabaseClient } from "../../libs/supabase";
import { getSignedUrlsInFolder, uploadFilesToFolder } from "../../libs/storage";
import { addNewAreaInFarmSchema } from "./schemas";

const AREAS_BASELINE_PHOTOS_BUCKET = "areas_baseline_photos";

export const getAreaListByFarmId = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const farmId = req.params.farmId as string;

    const { data: areas, error } = await supabaseClient(req.token!)
      .from("areas")
      .select("*")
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
      .select("*")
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

export const addNewAreaInFarm = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const farmId = req.params.farmId as string;

  const result = addNewAreaInFarmSchema.safeParse(req.body);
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
    tillagePractice,
    crop,
    attestationSignature,
    monthsUnderPractice,
  } = result.data;
  const files = req.files as Express.Multer.File[] | undefined;
  if (!files?.length) {
    res.status(400).json({ error: "At least 1 image is required" });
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

    const { error: insertError } = await supabase
      .from("areas")
      .insert({
        id: areaId,
        name,
        boundaries,
        description,
        farm_id: farmId,
        tillage_practice: tillagePractice,
        crop,
        attestation_signature: attestationSignature,
        months_under_practice: monthsUnderPractice,
      });

    if (insertError) {
      res.status(500).json({ error: "Failed to add area" });
      return;
    }

    res.status(201).json({ message: "Area was added successfully" });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
