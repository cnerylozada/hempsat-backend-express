-- Same decision as for practices: compost/manure belongs to the Compost & manure practice's own check-in
-- (organic_amendments_check_ins), not to the shared check_ins.
-- Dropping a column also drops every CHECK that mentions it, which removes
-- check_ins_compost_manure_details_together and check_ins_events_not_after_check_in; the second one is re-created.
alter table public.check_ins
  drop column compost_manure_at,
  drop column compost_manure_type,
  drop column compost_manure_amount_in_kg;

-- no table uses it any more (practices dropped its columns earlier)
drop type public.compost_manure_kind;

alter table public.check_ins
  add constraint check_ins_events_not_after_check_in
    check (
      coalesce(tillage_at, checked_at) <= checked_at
      and coalesce(fertilizer_at, checked_at) <= checked_at
      and coalesce(burn_at, checked_at) <= checked_at
      and coalesce(planted_at, checked_at) <= checked_at
    );
