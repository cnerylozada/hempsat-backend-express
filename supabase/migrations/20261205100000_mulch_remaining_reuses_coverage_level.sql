-- "How much of the area is covered now?" reuses coverage_level (the same enum as the start).
-- "None left" is no longer a value: null = no mulch left, like tillage (null = none) in the other sub-forms.
alter table public.mulching_check_ins
  alter column mulch_remaining drop not null;

alter table public.mulching_check_ins
  alter column mulch_remaining type public.coverage_level
  using (case when mulch_remaining = 'none' then null else mulch_remaining::text::public.coverage_level end);

drop type public.mulch_remaining_level;
