-- practice_closures: how a practice ended (same screen for every practice type). 1:1 with practices.
-- The date is practices.finished_at (null = active). The closing step also asks "Since your last check-in"
-- and photos: that is a normal check_ins row (shared answers only, no type-specific child), dated finished_at.
-- Harvest has no boolean: harvest_at and harvest_amount_in_kg are filled together or both null (crop failed / no harvest).

create type public.practice_end_reason as enum (
  'season_finished',   -- harvested or the cycle is done
  'crop_failed',       -- drought, flood, pests or disease
  'switching',         -- starting another practice on this area
  'cannot_continue'    -- no longer farming this area
);

create table public.practice_closures (
  id                    uuid primary key default gen_random_uuid(),
  practice_id           uuid not null,
  check_in_id           uuid not null references public.check_ins (id),  -- the closing check-in (its photos)
  end_reason            public.practice_end_reason not null,
  harvest_at            timestamptz,
  harvest_amount_in_kg  numeric(10,2) check (harvest_amount_in_kg > 0),   -- from this area only
  created_at            timestamptz not null default now(),

  constraint practice_closures_practice_id_key unique (practice_id),       -- a practice ends once
  constraint practice_closures_check_in_id_key unique (check_in_id),
  foreign key (practice_id) references public.practices (id),
  constraint practice_closures_harvest_together
    check ((harvest_at is null) = (harvest_amount_in_kg is null))
);

alter table public.practice_closures enable row level security;

-- read-only for users: rows are created by create_practice_closure, so there is no insert/update/delete policy
create policy "users can read own practice closures"
  on public.practice_closures for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = practice_closures.practice_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

-- Finishes a practice in one transaction: closing check-in + closure + practices.finished_at.
-- SECURITY DEFINER because users have no UPDATE policy on practices (records are not editable): the
-- ownership check is explicit. finished_at = the closing check-in's checked_at.
create or replace function public.create_practice_closure(p_check_in jsonb, p_closure jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_practice_id uuid := (p_check_in ->> 'practice_id')::uuid;
  v_finished_at timestamptz := (p_check_in ->> 'checked_at')::timestamptz;
  v_practice    public.practices;
  v_last        timestamptz;
  v_harvest_at  timestamptz := (p_closure ->> 'harvest_at')::timestamptz;
  v_check_in_id uuid;
begin
  select practices.* into v_practice
  from public.practices
  join public.areas on areas.id = practices.area_id
  join public.farms on farms.id = areas.farm_id
  where practices.id = v_practice_id
  and farms.user_id = (auth.jwt() ->> 'sub')
  for update of practices;

  if not found then
    raise exception 'practice not found' using errcode = 'P0002';
  end if;
  if v_practice.finished_at is not null then
    raise exception 'practice % is finished: it can''t be finished again', v_practice_id using errcode = 'P0001';
  end if;
  if v_finished_at > now() then
    raise exception 'finishedAt (%) can''t be in the future', v_finished_at using errcode = 'P0001';
  end if;

  select max(checked_at) into v_last from public.check_ins where practice_id = v_practice_id;
  if v_last is not null and v_finished_at < v_last then
    raise exception 'finishedAt (%) is before the last check-in (%)', v_finished_at, v_last using errcode = 'P0001';
  end if;

  if v_harvest_at is not null and (v_harvest_at > v_finished_at or v_harvest_at < v_practice.started_at) then
    raise exception 'harvestAt (%) must be between the start (%) and finishedAt (%)', v_harvest_at, v_practice.started_at, v_finished_at using errcode = 'P0001';
  end if;

  -- the check_ins trigger still checks the dates against the start (the practice is not finished yet)
  insert into public.check_ins (
    id, practice_id, practice_type, checked_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  )
  select
    id, practice_id, v_practice.type, checked_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  from jsonb_populate_record(null::public.check_ins, p_check_in)
  returning id into v_check_in_id;

  insert into public.practice_closures (practice_id, check_in_id, end_reason, harvest_at, harvest_amount_in_kg)
  select v_practice_id, v_check_in_id, end_reason, harvest_at, harvest_amount_in_kg
  from jsonb_populate_record(null::public.practice_closures, p_closure);

  update public.practices set finished_at = v_finished_at where id = v_practice_id;

  return v_practice_id;
end;
$$;
