-- check_ins: the MONITORING parent. One row per check-in of a practice; the shared "Since your last check-in"
-- step lives here, type-specific answers go in a child table (mulching_check_ins, organic_amendments_check_ins),
-- the same table-per-type pattern as practices. The closing check-in (create_practice_closure) has no child.
-- Not editable (no UPDATE/DELETE policy). Photos: check_ins_photos/{userId}/{checkInId}/.
create table public.check_ins (
  id                       uuid primary key default gen_random_uuid(),
  practice_id              uuid not null,
  practice_type            public.practice_type not null,
  checked_at               timestamptz not null,   -- the day the farmer reports; may differ from created_at
  planted_at               timestamptz,            -- only the check-in where planting is first reported

  -- same sub-forms as the practice's day-zero snapshot, plus the date of each event
  tillage_at               timestamptz,
  tillage_times            smallint check (tillage_times between 1 and 3),   -- 3 = "3 or more"
  tillage_area             public.coverage_level,
  tillage_practice         public.tillage_practice not null,                 -- calculated, never asked

  fertilizer_at            timestamptz,
  fertilizer_type          public.fertilizer_kind,
  fertilizer_amount_in_kg  numeric(10,2) check (fertilizer_amount_in_kg > 0),
  fertilizer_other         text,

  burn_at                  timestamptz,
  burn_material            public.burn_material_kind,
  burn_material_other      text,
  burn_area                public.coverage_level,

  created_at               timestamptz not null default now(),

  constraint check_ins_id_practice_type_key unique (id, practice_type),   -- target of the children's composite FK
  foreign key (practice_id, practice_type) references public.practices (id, type),

  constraint check_ins_tillage_details_together
    check ((tillage_times is null) = (tillage_area is null) and (tillage_times is null) = (tillage_at is null)),
  constraint check_ins_no_till_iff_not_tilled check ((tillage_times is null) = (tillage_practice = 'no_till')),
  constraint check_ins_tillage_practice_calculated check (tillage_practice in ('no_till', 'conventional')),

  constraint check_ins_fertilizer_details_together
    check ((fertilizer_type is null) = (fertilizer_amount_in_kg is null) and (fertilizer_type is null) = (fertilizer_at is null)),
  constraint check_ins_fertilizer_other_iff_other
    check (coalesce(fertilizer_type = 'other', false) = (fertilizer_other is not null)),

  constraint check_ins_burn_details_together
    check ((burn_material is null) = (burn_area is null) and (burn_material is null) = (burn_at is null)),
  constraint check_ins_burn_material_other_iff_other
    check (coalesce(burn_material = 'other', false) = (burn_material_other is not null)),

  constraint check_ins_events_not_after_check_in check (
    coalesce(tillage_at, checked_at) <= checked_at
    and coalesce(fertilizer_at, checked_at) <= checked_at
    and coalesce(burn_at, checked_at) <= checked_at
    and coalesce(planted_at, checked_at) <= checked_at
  )
);

create index check_ins_practice_id_checked_at_idx on public.check_ins (practice_id, checked_at desc);

alter table public.check_ins enable row level security;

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

-- a CHECK can't look at the practice row: no check-ins on a finished practice, none before the start,
-- and planting is reported once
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
    raise exception 'practice % is finished: no more check-ins can be added', new.practice_id using errcode = 'P0001';
  end if;
  if new.checked_at::date < v_practice.started_at::date then
    raise exception 'checkedAt (%) is before the practice started (%)', new.checked_at::date, v_practice.started_at::date using errcode = 'P0001';
  end if;
  if new.planted_at is not null and v_practice.planted_at is not null then
    raise exception 'plantedAt: the crop was already reported as planted on % when the practice started', v_practice.planted_at::date using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger check_ins_matches_practice
  before insert on public.check_ins
  for each row execute function public.check_in_matches_practice();

-- check-in photos: {userId}/{checkInId}/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('check_ins_photos', 'check_ins_photos', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "users can upload own check-in photos"
  on storage.objects for insert
  with check (
    bucket_id = 'check_ins_photos'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
  );

create policy "users can read own check-in photos"
  on storage.objects for select
  using (
    bucket_id = 'check_ins_photos'
    and (storage.foldername(name))[1] = (auth.jwt() ->> 'sub')
  );
