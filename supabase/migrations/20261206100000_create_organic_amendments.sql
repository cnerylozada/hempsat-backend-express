-- Compost & manure (practice_type 'organic_amendments'): the practice child (day zero: what was applied)
-- and its atomic create function. Check-ins come later.
-- Same table-per-type pattern as mulching_practices; the date applied is practices.started_at.
-- Value sets are guesses from the mockup. Photos live in storage, not here.

create type public.amendment_kind as enum ('compost', 'manure', 'other');
create type public.manure_animal_kind as enum ('cattle', 'poultry', 'pigs', 'sheep_or_goats', 'other');
create type public.moisture_level as enum ('wet', 'dry');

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
    check ((manure_animal = 'other') = (manure_animal_other is not null)),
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

-- takes the id from the payload (the controller uploads the photos first)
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
