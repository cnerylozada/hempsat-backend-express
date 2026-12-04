-- Baseline of an area: how the land was farmed before it joined. Credits are only paid for a change
-- from this baseline, so there is one baseline question per action we credit:
--   no-till             -> tillage_times (normal year, 0 = none) + tillage_area, tillage_practice calculated
--                          from them like practices/check_ins, months_under_practice
--   mulch / stop burning -> residue_management
--   cut synthetic N     -> fertilizer_type + fertilizer_yearly_amount_in_kg (normal year; all null = no chemical fertilizer)
--   compost / manure    -> added_amendments
--   cover crops / beans -> grew_cover_crops (between or alongside main crops)
-- irrigated is a model input for every practice. Grazing land, paddy rice and recently cleared land
-- are screened by an alert in the app (nothing stored).
-- tillage_times is a required answer: "none" is stored as 0 (tillage_area is then null). The fertilizer sub-form is
-- conditional on the app's Yes/No: filled = used, all null = not used.
-- Delete existing areas (and their practices) before applying: the new columns are NOT NULL.

create type residue_management as enum ('burned', 'removed', 'left_on_soil', 'plowed_in');

ALTER TABLE public.areas
  ADD COLUMN tillage_times smallint NOT NULL CHECK (tillage_times BETWEEN 0 AND 3), -- plow/hoe passes in a normal year, 0 = none, 3 = "3 or more"
  ADD COLUMN tillage_area coverage_level,                      -- null iff tillage_times = 0
  ADD COLUMN irrigated boolean NOT NULL,
  ADD COLUMN residue_management residue_management NOT NULL,  -- what usually happened to crop leftovers after harvest
  ADD COLUMN fertilizer_type fertilizer_kind,
  ADD COLUMN fertilizer_other text,                            -- required when fertilizer_type = 'other'
  ADD COLUMN fertilizer_yearly_amount_in_kg numeric(10,2) CHECK (fertilizer_yearly_amount_in_kg > 0), -- kg in a normal year
  ADD COLUMN added_amendments boolean NOT NULL,                -- usually added compost or manure
  ADD COLUMN grew_cover_crops boolean NOT NULL;                -- usually grew a cover crop or beans, between or alongside main crops

ALTER TABLE public.areas
  -- fertilizer sub-form: filled iff the farmer used chemical fertilizer (no *_used boolean)
  ADD CONSTRAINT areas_fertilizer_sub_form CHECK (
    (fertilizer_type IS NULL) = (fertilizer_yearly_amount_in_kg IS NULL)
  ),
  ADD CONSTRAINT areas_fertilizer_other_matches_type CHECK (
    (fertilizer_type = 'other') = (fertilizer_other IS NOT NULL)
    OR fertilizer_type IS NULL AND fertilizer_other IS NULL
  ),
  -- tillage sub-form, same rules as practices and check_ins: tillage_practice is the calculated claim
  -- (no_till iff no tillage). reduced and native_fallow stay in the shared enum but are never stored.
  ADD CONSTRAINT areas_tillage_sub_form CHECK ((tillage_times = 0) = (tillage_area IS NULL)),
  ADD CONSTRAINT areas_tillage_practice_calculated CHECK (
    tillage_practice IN ('no_till', 'conventional')
    AND (tillage_times = 0) = (tillage_practice = 'no_till')
  );
