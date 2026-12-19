create type public.practice_type as enum ('mulching', 'organic_amendments', 'cover_crops');
create type public.input_source as enum ('this_farm', 'brought_in');
create type public.burn_material_kind as enum ('crop_residue', 'weeds_or_brush', 'other');

-- practices: the parent of every practice type (table-per-type). What is common to every type lives here:
-- the crop and the day-zero snapshot of tillage, fertilizer and burning. Type-specific answers go in a child
-- table (mulching_practices, organic_amendments_practices) with a composite FK to UNIQUE (id, type).
-- A sub-form is "on" iff its columns are filled (no *_used booleans). finished_at null = active; it is set by
-- create_practice_closure. Records are not editable (no UPDATE policy). Photos: practices_photos/{userId}/{practiceId}/.
create table public.practices (
  id                       uuid primary key default gen_random_uuid(),
  area_id                  uuid not null references public.areas (id),
  type                     public.practice_type not null,
  crop                     text not null,
  planted_at               timestamptz,
  started_at               timestamptz not null,
  finished_at              timestamptz,

  tillage_times            smallint check (tillage_times between 1 and 3),  -- null = no tillage, 3 = "3 or more"
  tillage_area             public.coverage_level,
  tillage_practice         public.tillage_practice not null,                -- calculated, never asked

  fertilizer_type          public.fertilizer_kind,
  fertilizer_other         text,
  fertilizer_amount_in_kg  numeric(10,2) check (fertilizer_amount_in_kg > 0),

  burn_material            public.burn_material_kind,
  burn_material_other      text,
  burn_area                public.coverage_level,

  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),

  constraint practices_id_type_key unique (id, type),   -- target of the children's composite FK
  constraint practices_finished_after_started check (finished_at is null or finished_at >= started_at),

  constraint practices_tillage_details_together check ((tillage_times is null) = (tillage_area is null)),
  constraint practices_no_till_iff_not_tilled check ((tillage_times is null) = (tillage_practice = 'no_till')),
  constraint practices_tillage_practice_calculated check (tillage_practice in ('no_till', 'conventional')),

  constraint practices_fertilizer_details_together check ((fertilizer_type is null) = (fertilizer_amount_in_kg is null)),
  constraint practices_fertilizer_other_iff_other
    check (coalesce(fertilizer_type = 'other', false) = (fertilizer_other is not null)),

  constraint practices_burn_details_together check ((burn_material is null) = (burn_area is null)),
  constraint practices_burn_material_other_iff_other
    check (coalesce(burn_material = 'other', false) = (burn_material_other is not null))
);

-- one active practice per area (409 on conflict)
create unique index one_active_practice_per_area on public.practices (area_id) where finished_at is null;

alter table public.practices enable row level security;

create policy "users can read own practices"
  on public.practices for select
  using (
    exists (
      select 1 from public.areas
      join public.farms on farms.id = areas.farm_id
      where areas.id = practices.area_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

create policy "users can insert own practices"
  on public.practices for insert
  with check (
    exists (
      select 1 from public.areas
      join public.farms on farms.id = areas.farm_id
      where areas.id = practices.area_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

-- practice photos: {userId}/{practiceId}/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('practices_photos', 'practices_photos', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "users can upload own practice photos"
  on storage.objects for insert
  with check (
    bucket_id = 'practices_photos'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
  );

create policy "users can read own practice photos"
  on storage.objects for select
  using (
    bucket_id = 'practices_photos'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
  );
