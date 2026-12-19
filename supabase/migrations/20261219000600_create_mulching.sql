-- Mulching (practice_type 'mulching'): the practice child (day zero: the mulch laid), the check-in child
-- (how much is left + any mulch added) and their atomic create functions. Material values are guesses.

create type public.mulch_material as enum ('crop_residue', 'straw_or_hay', 'leaves_and_cuttings', 'other');
create type public.material_state as enum ('fresh_green', 'dry');

-- mulching_practices: child of practices, 1:1. The date laid is practices.started_at.
create table public.mulching_practices (
  id                  uuid primary key default gen_random_uuid(),
  practice_id         uuid not null,
  practice_type       public.practice_type not null default 'mulching' check (practice_type = 'mulching'),
  material            public.mulch_material not null,
  material_other      text,
  material_state      public.material_state not null,
  source              public.input_source not null,
  source_description  text,                                                   -- where it was brought in from
  mulch_amount_in_kg  numeric(10,2) not null check (mulch_amount_in_kg > 0),
  coverage            public.coverage_level not null,

  constraint mulching_practices_practice_id_key unique (practice_id),
  foreign key (practice_id, practice_type) references public.practices (id, type),

  constraint mulching_practices_material_other_iff_other check ((material = 'other') = (material_other is not null)),
  constraint mulching_practices_source_description_iff_brought_in
    check ((source = 'brought_in') = (source_description is not null))
);

alter table public.mulching_practices enable row level security;

create policy "users can read own mulching practices"
  on public.mulching_practices for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = mulching_practices.practice_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

create policy "users can insert own mulching practices"
  on public.mulching_practices for insert
  with check (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = mulching_practices.practice_id
      and farms.user_id = (auth.jwt() ->> 'sub')
    )
  );

-- mulching_check_ins: child of check_ins, 1:1. mulch_remaining: "How much of the area is covered now?"
-- (null = no mulch left). The "added" sub-form is filled together or not at all.
create table public.mulching_check_ins (
  id                  uuid primary key default gen_random_uuid(),
  check_in_id         uuid not null,
  practice_type       public.practice_type not null default 'mulching' check (practice_type = 'mulching'),
  mulch_remaining     public.coverage_level,

  mulch_added_at      timestamptz,
  material            public.mulch_material,
  material_other      text,
  material_state      public.material_state,
  source              public.input_source,
  source_description  text,
  mulch_amount_in_kg  numeric(10,2) check (mulch_amount_in_kg > 0),

  constraint mulching_check_ins_check_in_id_key unique (check_in_id),
  foreign key (check_in_id, practice_type) references public.check_ins (id, practice_type),

  constraint mulching_check_ins_added_details_together check (
    (mulch_added_at is null) = (material is null)
    and (mulch_added_at is null) = (material_state is null)
    and (mulch_added_at is null) = (source is null)
    and (mulch_added_at is null) = (mulch_amount_in_kg is null)
  ),
  constraint mulching_check_ins_material_other_iff_other
    check (coalesce(material = 'other', false) = (material_other is not null)),
  constraint mulching_check_ins_source_description_iff_brought_in
    check (coalesce(source = 'brought_in', false) = (source_description is not null))
);

alter table public.mulching_check_ins enable row level security;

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

-- nothing can be added after the day of the check-in (a CHECK can't look at the parent row)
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
    raise exception 'mulchAddedAt (%) can''t be after the check-in date (checkedAt %)', new.mulch_added_at, v_checked_at using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger mulching_check_ins_added_at_not_after_check_in
  before insert on public.mulching_check_ins
  for each row execute function public.mulching_check_in_added_at_not_after_check_in();

-- inserts both rows in one transaction; takes the id from the payload (the controller uploads the photos first)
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
    id, area_id, type, crop, planted_at, started_at,
    tillage_times, tillage_area, tillage_practice,
    fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_material, burn_material_other, burn_area
  )
  select
    id, area_id, 'mulching', crop, planted_at, started_at,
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

-- same, for a check-in. The trigger on check_ins rejects finished practices, dates before the start and double planting.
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
    id, practice_id, practice_type, checked_at, planted_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  )
  select
    id, practice_id, 'mulching', checked_at, planted_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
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
