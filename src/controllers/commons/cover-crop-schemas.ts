import { z } from "zod";
import { jsonField } from "../utils";

// The cover crop itself: asked when the practice starts.
export const coverCropInputFields = {
  species: jsonField(
    z
      .array(
        z.enum([
          // beans & legumes
          "common_beans",
          "cowpea",
          "pigeon_pea",
          "lablab",
          "velvet_bean",
          "sunn_hemp",
          "vetch",
          "clover",
          "other_legume",
          // grasses & others
          "oats",
          "rye",
          "radish",
          "millet",
          "sorghum",
          "mustard",
          "buckwheat",
          "other",
        ]),
      )
      .min(1),
  ),
  speciesOther: z.string().optional(),
  sowingPattern: z.enum(["alone", "with_main_crop"]),
};
