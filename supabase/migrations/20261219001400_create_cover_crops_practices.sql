-- Cover crops & beans (practice_type 'cover_crops'): the practice child (day zero: what was sown) and its
-- atomic create function. Check-ins come in a later migration.

create type public.cover_crop_species as enum (
  -- beans & legumes (fix nitrogen: derived from this list, not a column)
  'common_beans', 'cowpea', 'pigeon_pea', 'lablab', 'velvet_bean', 'sunn_hemp', 'vetch', 'clover', 'other_legume',
  -- grasses & others
  'oats', 'rye', 'radish', 'millet', 'sorghum', 'mustard', 'buckwheat', 'other'
);
create type public.sowing_pattern as enum ('alone', 'with_main_crop');

-- cover_crops_practices: child of practices, 1:1. The date sown is practices.started_at; practices.crop is the main crop.
create table public.cover_crops_practices (
  id              uuid primary key default gen_random_uuid(),
  practice_id     uuid not null,
  practice_type   public.practice_type not null default 'cover_crops' check (practice_type = 'cover_crops'),
  species         public.cover_crop_species[] not null check (cardinality(species) > 0),  -- mixes are common
  species_other   text,
  sowing_pattern  public.sowing_pattern not null,                                         -- with_main_crop = intercropping
  coverage        public.coverage_level not null,

  constraint cover_crops_practices_practice_id_key unique (practice_id),
  foreign key (practice_id, practice_type) references public.practices (id, type),

  constraint cover_crops_practices_species_other_iff_other
    check (('other_legume' = any (species) or 'other' = any (species)) = (species_other is not null))
);

alter table public.cover_crops_practices enable row level security;

create policy "users can read own cover crops practices"
  on public.cover_crops_practices for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = cover_crops_practices.practice_id
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can insert own cover crops practices"
  on public.cover_crops_practices for insert
  with check (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = cover_crops_practices.practice_id
      and farms.user_id = (select auth.uid())
    )
  );

-- inserts both rows in one transaction; takes the id from the payload (the controller uploads the photos first)
create or replace function public.create_cover_crops_practice(p_practice jsonb, p_cover_crop jsonb)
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
    id, area_id, 'cover_crops', crop, planted_at, started_at,
    tillage_times, tillage_area, tillage_practice,
    fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_material, burn_material_other, burn_area
  from jsonb_populate_record(null::public.practices, p_practice)
  returning id into v_practice_id;

  insert into public.cover_crops_practices (practice_id, species, species_other, sowing_pattern, coverage)
  select v_practice_id, species, species_other, sowing_pattern, coverage
  from jsonb_populate_record(null::public.cover_crops_practices, p_cover_crop);

  return v_practice_id;
end;
$$;
