import { Request, Response } from "express";
import { supabasePublicClient } from "../libs/supabase";

// The frontend hashes a record following this template, so the hash can be
// rebuilt and checked against the one recorded on chain.
export const getCanonicalTemplate = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { data, error } = await supabasePublicClient()
    .from("canonical_templates")
    .select("template")
    .eq("table_name", req.params.tableName as string)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: error.message });
    return;
  }
  if (!data) {
    res.status(404).json({ error: "Template not found" });
    return;
  }

  res.json(data.template);
};
