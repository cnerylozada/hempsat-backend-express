-- mulching_check_ins: the mulching-specific half of a check-in (child of check_ins, 1:1).
-- check_ins holds what every practice type reports (tillage, fertilizer, burning, compost/manure, planting);
-- this table holds only what mulching adds: how much mulch is still covering the soil and any mulch added.
-- Photos live in storage (check_ins_photos/{userId}/{checkInId}/), not here.

-- "How much of the area is covered now?" — unlike coverage_level (the start), the mulch can be gone entirely
create type public.mulch_remaining_level as enum ('all', 'about_half', 'small_part', 'none');

create table public.mulching_check_ins (
  id              uuid primary key default gen_random_uuid(),
  check_in_id     uuid not null,
  practice_type   public.practice_type not null default 'mulching'
                    check (practice_type = 'mulching'),

  mulch_remaining public.mulch_remaining_level not null,   -- cover left today: is the soil still protected?

  -- "Did you add more mulch?": the sub-form is filled together or not at all (no boolean).
  -- Same names and meaning as in mulching_practices.
  mulch_added_at      timestamptz,
  material            public.mulch_material,
  material_other      text,
  material_state      public.material_state,
  source              public.input_source,
  source_description  text,
  mulch_amount_in_kg  numeric(10,2) check (mulch_amount_in_kg > 0),

  constraint mulching_check_ins_check_in_id_key unique (check_in_id),   -- exactly one row per check-in
  foreign key (check_in_id, practice_type) references public.check_ins (id, practice_type),

  constraint mulching_check_ins_added_details_together
    check (
      (mulch_added_at is null) = (material is null)
      and (mulch_added_at is null) = (material_state is null)
      and (mulch_added_at is null) = (source is null)
      and (mulch_added_at is null) = (mulch_amount_in_kg is null)
    ),
  constraint mulching_check_ins_material_other_required
    check (material is distinct from 'other' or material_other is not null),
  constraint mulching_check_ins_material_other_only_if_other
    check (material = 'other' or material_other is null),
  -- brought-in mulch is a leakage risk, so say where it came from
  constraint mulching_check_ins_source_description_required
    check (source is distinct from 'brought_in' or source_description is not null),
  constraint mulching_check_ins_source_description_only_if_brought_in
    check (source = 'brought_in' or source_description is null)
);

alter table public.mulching_check_ins enable row level security;

-- ownership through check_ins -> practices -> areas -> farms. No UPDATE/DELETE: a signed check-in is not editable.
create policy "users can read own mulching check-ins"
  on public.mulching_check_ins for select
  using (
    exists (
      select 1 from public.check_ins
      join public.practices on practices.id = check_ins.practice_id
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where check_ins.id = mulching_check_ins.check_in_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

create policy "users can insert own mulching check-ins"
  on public.mulching_check_ins for insert
  with check (
    exists (
      select 1 from public.check_ins
      join public.practices on practices.id = check_ins.practice_id
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where check_ins.id = mulching_check_ins.check_in_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

-- mulch can't be added after the day of the check-in (a CHECK can't look at the parent row)
create or replace function public.mulching_check_in_added_at_not_after_check_in()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_checked_at timestamptz;
begin
  select checked_at into v_checked_at from public.check_ins where id = new.check_in_id;
  if new.mulch_added_at is not null and new.mulch_added_at > v_checked_at then
    raise exception 'mulch cannot be added after the check-in date' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger mulching_check_ins_added_at_not_after_check_in
  before insert on public.mulching_check_ins
  for each row execute function public.mulching_check_in_added_at_not_after_check_in();

-- inserts both rows in one transaction (same pattern as create_mulching_practice); returns the check-in id.
-- The trigger on check_ins rejects finished practices, dates before the start and double planting.
create or replace function public.create_mulching_check_in(p_check_in jsonb, p_mulching jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_check_in_id uuid;
begin
  insert into public.check_ins (
    practice_id, practice_type, checked_at, planted_at, attestation_signature,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area,
    compost_manure_at, compost_manure_type, compost_manure_amount_in_kg
  )
  select
    practice_id, 'mulching', checked_at, planted_at, attestation_signature,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area,
    compost_manure_at, compost_manure_type, compost_manure_amount_in_kg
  from jsonb_populate_record(null::public.check_ins, p_check_in)
  returning id into v_check_in_id;

  insert into public.mulching_check_ins (
    check_in_id, mulch_remaining,
    mulch_added_at, material, material_other, material_state,
    source, source_description, mulch_amount_in_kg
  )
  select
    v_check_in_id, mulch_remaining,
    mulch_added_at, material, material_other, material_state,
    source, source_description, mulch_amount_in_kg
  from jsonb_populate_record(null::public.mulching_check_ins, p_mulching);

  return v_check_in_id;
end;
$$;
