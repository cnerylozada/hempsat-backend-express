-- Enums shared by areas, practices and check_ins.
-- tillage_practice is calculated everywhere: no_till iff no tillage, else conventional. reduced and
-- native_fallow are never stored (CHECKs below) until they can be evidenced.
create type public.tillage_practice as enum ('conventional', 'reduced', 'no_till', 'native_fallow');
create type public.coverage_level as enum ('all', 'about_half', 'small_part');
create type public.fertilizer_kind as enum ('urea', 'npk', 'other');
create type public.residue_management as enum ('burned', 'removed', 'left_on_soil', 'plowed_in');

-- areas: a cropland plot inside a farm, with its BASELINE: how it was farmed before it joined.
-- Credits are only paid for a change from this baseline, so there is one question per credited action:
--   no-till              -> tillage_times (normal year, 0 = none) + tillage_area, tillage_practice calculated,
--                           months_under_practice
--   mulch / stop burning -> residue_management
--   cut synthetic N      -> fertilizer_type + fertilizer_yearly_amount_in_kg (normal year; all null = none used)
--   compost / manure     -> added_amendments
--   cover crops / beans  -> grew_cover_crops (between or alongside main crops)
-- irrigated is a model input for every practice. Grazing land, paddy rice and recently cleared land are
-- screened by an alert in the app (nothing stored). Photos: areas_baseline_photos/{userId}/{areaId}/.
create table public.areas (
  id                              uuid primary key default gen_random_uuid(),
  farm_id                         uuid not null references public.farms (id),
  name                            text not null,
  description                     text not null,
  boundaries                      jsonb,
  crop                            text not null,

  -- baseline
  tillage_times                   smallint not null check (tillage_times between 0 and 3), -- passes in a normal year, 0 = none, 3 = "3 or more"
  tillage_area                    public.coverage_level,                                   -- null iff tillage_times = 0
  tillage_practice                public.tillage_practice not null,                        -- calculated, never asked
  months_under_practice           integer not null,
  irrigated                       boolean not null,
  residue_management              public.residue_management not null,                      -- what usually happened to crop leftovers
  fertilizer_type                 public.fertilizer_kind,
  fertilizer_other                text,
  fertilizer_yearly_amount_in_kg  numeric(10,2) check (fertilizer_yearly_amount_in_kg > 0),
  added_amendments                boolean not null,                                        -- usually added compost or manure
  grew_cover_crops                boolean not null,                                        -- usually grew a cover crop or beans

  created_at                      timestamptz not null default now(),
  updated_at                      timestamptz not null default now(),

  constraint areas_tillage_sub_form check ((tillage_times = 0) = (tillage_area is null)),
  constraint areas_tillage_practice_calculated check (
    tillage_practice in ('no_till', 'conventional')
    and (tillage_times = 0) = (tillage_practice = 'no_till')
  ),
  -- fertilizer sub-form: filled iff chemical fertilizer was used (no *_used boolean)
  constraint areas_fertilizer_sub_form check ((fertilizer_type is null) = (fertilizer_yearly_amount_in_kg is null)),
  constraint areas_fertilizer_other_iff_other
    check (coalesce(fertilizer_type = 'other', false) = (fertilizer_other is not null))
);

alter table public.areas enable row level security;

create policy "users can read own areas"
  on public.areas for select
  using (
    exists (
      select 1 from public.farms
      where farms.id = areas.farm_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

create policy "users can insert own areas"
  on public.areas for insert
  with check (
    exists (
      select 1 from public.farms
      where farms.id = areas.farm_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

-- baseline photos: {userId}/{areaId}/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('areas_baseline_photos', 'areas_baseline_photos', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "users can upload own area photos"
  on storage.objects for insert
  with check (
    bucket_id = 'areas_baseline_photos'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
  );

create policy "users can read own area photos"
  on storage.objects for select
  using (
    bucket_id = 'areas_baseline_photos'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
  );
