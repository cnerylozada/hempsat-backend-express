import { Request, Response } from "express";
import { supabaseClient } from "../../libs/supabase";

export const getPracticeListByAreaId = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const areaId = req.params.areaId as string;

    const { data: practices, error } = await supabaseClient(req.token!)
      .from("practices")
      .select(
        "id, type, crop, started_at, finished_at, tillage_practice, created_at",
      )
      .eq("area_id", areaId)
      .order("created_at", { ascending: false });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    res.json(practices);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Something went wrong";
    res.status(500).json({ error: message });
  }
};
