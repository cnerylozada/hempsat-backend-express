-- Compost & manure (practice_type 'organic_amendments'): the practice child (day zero: what was applied),
-- the check-in child ("Did you apply more?") and their atomic create functions. Value sets are guesses.

create type public.amendment_kind as enum ('compost', 'manure', 'other');
create type public.manure_animal_kind as enum ('cattle', 'poultry', 'pigs', 'sheep_or_goats', 'other');
create type public.moisture_level as enum ('wet', 'dry');

-- organic_amendments_practices: child of practices, 1:1. The date applied is practices.started_at.
create table public.organic_amendments_practices (
  id                      uuid primary key default gen_random_uuid(),
  practice_id             uuid not null,
  practice_type           public.practice_type not null default 'organic_amendments'
                            check (practice_type = 'organic_amendments'),
  amendment_type          public.amendment_kind not null,
  amendment_other         text,
  manure_animal           public.manure_animal_kind,     -- only for manure
  manure_animal_other     text,
  moisture                public.moisture_level not null,
  source                  public.input_source not null,
  source_description      text,                          -- where it was brought in from
  amendment_amount_in_kg  numeric(10,2) not null check (amendment_amount_in_kg > 0),
  coverage                public.coverage_level not null,

  constraint organic_amendments_practices_practice_id_key unique (practice_id),
  foreign key (practice_id, practice_type) references public.practices (id, type),

  constraint organic_amendments_practices_other_iff_other
    check ((amendment_type = 'other') = (amendment_other is not null)),
  constraint organic_amendments_practices_animal_iff_manure
    check ((amendment_type = 'manure') = (manure_animal is not null)),
  constraint organic_amendments_practices_animal_other_iff_other
    check (coalesce(manure_animal = 'other', false) = (manure_animal_other is not null)),
  constraint organic_amendments_practices_source_description_iff_brought_in
    check ((source = 'brought_in') = (source_description is not null))
);

alter table public.organic_amendments_practices enable row level security;

create policy "users can read own organic amendments practices"
  on public.organic_amendments_practices for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = organic_amendments_practices.practice_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

create policy "users can insert own organic amendments practices"
  on public.organic_amendments_practices for insert
  with check (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = organic_amendments_practices.practice_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

-- organic_amendments_check_ins: child of check_ins, 1:1. Unlike mulching there is no "how much is left"
-- question (compost and manure work into the soil), so a check-in with nothing applied has a row with all nulls.
create table public.organic_amendments_check_ins (
  id                      uuid primary key default gen_random_uuid(),
  check_in_id             uuid not null,
  practice_type           public.practice_type not null default 'organic_amendments'
                            check (practice_type = 'organic_amendments'),

  amendment_added_at      timestamptz,
  amendment_type          public.amendment_kind,
  amendment_other         text,
  manure_animal           public.manure_animal_kind,
  manure_animal_other     text,
  moisture                public.moisture_level,
  source                  public.input_source,
  source_description      text,
  amendment_amount_in_kg  numeric(10,2) check (amendment_amount_in_kg > 0),
  coverage                public.coverage_level,

  constraint organic_amendments_check_ins_check_in_id_key unique (check_in_id),
  foreign key (check_in_id, practice_type) references public.check_ins (id, practice_type),

  constraint organic_amendments_check_ins_added_details_together check (
    (amendment_added_at is null) = (amendment_type is null)
    and (amendment_added_at is null) = (moisture is null)
    and (amendment_added_at is null) = (source is null)
    and (amendment_added_at is null) = (amendment_amount_in_kg is null)
    and (amendment_added_at is null) = (coverage is null)
  ),
  -- coalesce because the sub-form can be empty
  constraint organic_amendments_check_ins_other_iff_other
    check (coalesce(amendment_type = 'other', false) = (amendment_other is not null)),
  constraint organic_amendments_check_ins_animal_iff_manure
    check (coalesce(amendment_type = 'manure', false) = (manure_animal is not null)),
  constraint organic_amendments_check_ins_animal_other_iff_other
    check (coalesce(manure_animal = 'other', false) = (manure_animal_other is not null)),
  constraint organic_amendments_check_ins_source_description_iff_brought_in
    check (coalesce(source = 'brought_in', false) = (source_description is not null))
);

alter table public.organic_amendments_check_ins enable row level security;

create policy "users can read own organic amendments check-ins"
  on public.organic_amendments_check_ins for select
  using (
    exists (
      select 1 from public.check_ins
      join public.practices on practices.id = check_ins.practice_id
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where check_ins.id = organic_amendments_check_ins.check_in_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

create policy "users can insert own organic amendments check-ins"
  on public.organic_amendments_check_ins for insert
  with check (
    exists (
      select 1 from public.check_ins
      join public.practices on practices.id = check_ins.practice_id
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where check_ins.id = organic_amendments_check_ins.check_in_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

-- nothing can be applied after the day of the check-in (a CHECK can't look at the parent row)
create or replace function public.organic_amendments_check_in_added_at_not_after_check_in()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_checked_at timestamptz;
begin
  select checked_at into v_checked_at from public.check_ins where id = new.check_in_id;
  if new.amendment_added_at is not null and new.amendment_added_at > v_checked_at then
    raise exception 'amendmentAddedAt (%) can''t be after the check-in date (checkedAt %)', new.amendment_added_at, v_checked_at using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger organic_amendments_check_ins_added_at_not_after_check_in
  before insert on public.organic_amendments_check_ins
  for each row execute function public.organic_amendments_check_in_added_at_not_after_check_in();

-- inserts both rows in one transaction; takes the id from the payload (the controller uploads the photos first)
create or replace function public.create_organic_amendments_practice(p_practice jsonb, p_amendment jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_practice_id uuid;
begin
  insert into public.practices (
    id, area_id, type, crop, planted_at, started_at,
    tillage_times, tillage_area, tillage_practice,
    fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_material, burn_material_other, burn_area
  )
  select
    id, area_id, 'organic_amendments', crop, planted_at, started_at,
    tillage_times, tillage_area, tillage_practice,
    fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_material, burn_material_other, burn_area
  from jsonb_populate_record(null::public.practices, p_practice)
  returning id into v_practice_id;

  insert into public.organic_amendments_practices (
    practice_id, amendment_type, amendment_other, manure_animal, manure_animal_other,
    moisture, source, source_description, amendment_amount_in_kg, coverage
  )
  select
    v_practice_id, amendment_type, amendment_other, manure_animal, manure_animal_other,
    moisture, source, source_description, amendment_amount_in_kg, coverage
  from jsonb_populate_record(null::public.organic_amendments_practices, p_amendment);

  return v_practice_id;
end;
$$;

-- same, for a check-in. The trigger on check_ins rejects finished practices, dates before the start and double planting.
create or replace function public.create_organic_amendments_check_in(p_check_in jsonb, p_amendment jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_check_in_id uuid;
begin
  insert into public.check_ins (
    id, practice_id, practice_type, checked_at, planted_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  )
  select
    id, practice_id, 'organic_amendments', checked_at, planted_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  from jsonb_populate_record(null::public.check_ins, p_check_in)
  returning id into v_check_in_id;

  insert into public.organic_amendments_check_ins (
    check_in_id, amendment_added_at, amendment_type, amendment_other, manure_animal, manure_animal_other,
    moisture, source, source_description, amendment_amount_in_kg, coverage
  )
  select
    v_check_in_id, amendment_added_at, amendment_type, amendment_other, manure_animal, manure_animal_other,
    moisture, source, source_description, amendment_amount_in_kg, coverage
  from jsonb_populate_record(null::public.organic_amendments_check_ins, p_amendment);

  return v_check_in_id;
end;
$$;
