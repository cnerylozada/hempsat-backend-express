-- check_ins: the MONITORING parent. One row per check-in of a practice; what is common to every practice
-- type lives here (the shared "Since your last check-in" step), type-specific answers go in a child table
-- (mulching_check_ins, ...), the same table-per-type pattern as practices / mulching_practices.
--
-- Reuses the enums created for practices (practice_type, tillage_practice, coverage_level, fertilizer_kind,
-- burn_material_kind, compost_manure_kind). Photos live in storage (check_ins_photos/{userId}/{checkInId}/), not here.
create table public.check_ins (
  id                    uuid primary key default gen_random_uuid(),
  practice_id           uuid not null,
  practice_type         public.practice_type not null,
  checked_at            timestamptz not null,          -- the day the farmer reports; may differ from created_at
  planted_at            timestamptz,                   -- only filled by the check-in where planting is first reported
  attestation_signature text not null,

  -- "Since your last check-in": same sub-forms as the practices day-zero snapshot, plus the date of each event.
  -- An option is "checked" iff its columns are filled (no *_used booleans).
  tillage_at            timestamptz,
  tillage_times         smallint check (tillage_times between 1 and 3),   -- 3 = "3 or more"
  tillage_area          public.coverage_level,
  tillage_practice      public.tillage_practice not null,  -- the signed claim for this period; calculated, not asked

  fertilizer_at         timestamptz,
  fertilizer_type       public.fertilizer_kind,
  fertilizer_amount_in_kg numeric(10,2) check (fertilizer_amount_in_kg > 0),
  fertilizer_other      text,

  burn_at               timestamptz,
  burn_material         public.burn_material_kind,
  burn_material_other   text,
  burn_area             public.coverage_level,

  compost_manure_at     timestamptz,
  compost_manure_type   public.compost_manure_kind,
  compost_manure_amount_in_kg numeric(10,2) check (compost_manure_amount_in_kg > 0),

  created_at            timestamptz not null default now(),

  unique (id, practice_type),                          -- target for the child tables' composite FK
  foreign key (practice_id, practice_type) references public.practices (id, type),

  -- zero-till is the highest-scrutiny claim: no_till for the period iff no tillage pass was reported
  constraint check_ins_no_till_iff_not_tilled
    check ((tillage_times is null) = (tillage_practice = 'no_till')),
  constraint check_ins_tillage_not_native_fallow
    check (tillage_practice <> 'native_fallow'),
  -- each sub-form is filled together or not at all
  constraint check_ins_tillage_details_together
    check ((tillage_times is null) = (tillage_area is null) and (tillage_times is null) = (tillage_at is null)),
  constraint check_ins_fertilizer_details_together
    check ((fertilizer_type is null) = (fertilizer_amount_in_kg is null) and (fertilizer_type is null) = (fertilizer_at is null)),
  constraint check_ins_fertilizer_other_required
    check (fertilizer_type is distinct from 'other' or fertilizer_other is not null),
  constraint check_ins_fertilizer_other_only_if_other
    check (fertilizer_type = 'other' or fertilizer_other is null),
  constraint check_ins_burn_details_together
    check ((burn_material is null) = (burn_area is null) and (burn_material is null) = (burn_at is null)),
  constraint check_ins_burn_material_other_required
    check (burn_material is distinct from 'other' or burn_material_other is not null),
  constraint check_ins_burn_material_other_only_if_other
    check (burn_material = 'other' or burn_material_other is null),
  constraint check_ins_compost_manure_details_together
    check ((compost_manure_type is null) = (compost_manure_amount_in_kg is null) and (compost_manure_type is null) = (compost_manure_at is null)),
  -- nothing can be reported as happening after the day of the check-in
  constraint check_ins_events_not_after_check_in
    check (
      coalesce(tillage_at, checked_at) <= checked_at
      and coalesce(fertilizer_at, checked_at) <= checked_at
      and coalesce(burn_at, checked_at) <= checked_at
      and coalesce(compost_manure_at, checked_at) <= checked_at
      and coalesce(planted_at, checked_at) <= checked_at
    )
);

create index check_ins_practice_id_checked_at_idx on public.check_ins (practice_id, checked_at desc);

alter table public.check_ins enable row level security;

-- ownership is checked through practices -> areas -> farms, like the other practice tables.
-- No UPDATE/DELETE policies: a signed check-in is not editable.
create policy "users can read own check-ins"
  on public.check_ins for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = check_ins.practice_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

create policy "users can insert own check-ins"
  on public.check_ins for insert
  with check (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = check_ins.practice_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

-- rules that look at the parent practice, so a CHECK can't express them
create or replace function public.check_in_matches_practice()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_practice public.practices;
begin
  select * into v_practice from public.practices where id = new.practice_id;

  if v_practice.finished_at is not null then
    raise exception 'practice % is finished: no more check-ins', new.practice_id using errcode = 'P0001';
  end if;
  if new.checked_at::date < v_practice.started_at::date then
    raise exception 'check-in is dated before the practice started' using errcode = 'P0001';
  end if;
  -- planting is reported once: only while the practice itself has no planting date
  if new.planted_at is not null and v_practice.planted_at is not null then
    raise exception 'the crop was already planted at the start of this practice' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger check_ins_matches_practice
  before insert on public.check_ins
  for each row execute function public.check_in_matches_practice();

-- ---------------------------------------------------------------------------------------------
-- Mulching start flow, trimmed to what the credit needs:
--  * tillage_tool: never changed the claim (any tillage is stored as 'conventional'), 'tractor' is ambiguous
--  * compost_manure_*: belongs to the Compost & manure practice's own start form
-- Dropping a column also drops every CHECK that mentions it, so the tillage rule is re-created below.
-- ---------------------------------------------------------------------------------------------
alter table public.practices
  drop column tillage_tool,
  drop column compost_manure_type,
  drop column compost_manure_amount_in_kg;

drop type public.tillage_tool;

alter table public.practices
  add constraint practices_tillage_details_together
    check ((tillage_times is null) = (tillage_area is null));

create or replace function public.create_mulching_practice(p_practice jsonb, p_mulching jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_practice_id uuid;
begin
  insert into public.practices (
    area_id, type, crop, planted_at, started_at, attestation_signature,
    tillage_times, tillage_area, tillage_practice,
    fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_material, burn_material_other, burn_area
  )
  select
    area_id, 'mulching', crop, planted_at, started_at, attestation_signature,
    tillage_times, tillage_area, tillage_practice,
    fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_material, burn_material_other, burn_area
  from jsonb_populate_record(null::public.practices, p_practice)
  returning id into v_practice_id;

  insert into public.mulching_practices (
    practice_id, material, material_other, material_state,
    source, source_description, mulch_amount_in_kg, coverage
  )
  select
    v_practice_id, material, material_other, material_state,
    source, source_description, mulch_amount_in_kg, coverage
  from jsonb_populate_record(null::public.mulching_practices, p_mulching);

  return v_practice_id;
end;
$$;
