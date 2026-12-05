-- organic_amendments_check_ins: the compost & manure half of a check-in (child of check_ins, 1:1).
-- check_ins holds the shared "Since your last check-in" step; this table holds only
-- "Did you apply more compost or manure?". Unlike mulching there is no "how much is left" question
-- (compost and manure work into the soil), so a check-in with nothing applied has a row with all nulls.
-- Same names and meaning as organic_amendments_practices, plus the date it was applied.
-- Photos live in storage (check_ins_photos/{userId}/{checkInId}/), not here.

create table public.organic_amendments_check_ins (
  id                      uuid primary key default gen_random_uuid(),
  check_in_id             uuid not null,
  practice_type           public.practice_type not null default 'organic_amendments'
                            check (practice_type = 'organic_amendments'),

  -- "What you applied": filled together or not at all (no boolean)
  amendment_added_at      timestamptz,
  amendment_type          public.amendment_kind,
  amendment_other         text,
  manure_animal           public.manure_animal_kind,     -- only for manure
  manure_animal_other     text,
  moisture                public.moisture_level,
  source                  public.input_source,
  source_description      text,                          -- where it was brought in from
  amendment_amount_in_kg  numeric(10,2) check (amendment_amount_in_kg > 0),
  coverage                public.coverage_level,

  constraint organic_amendments_check_ins_check_in_id_key unique (check_in_id),   -- exactly one row per check-in
  foreign key (check_in_id, practice_type) references public.check_ins (id, practice_type),

  constraint organic_amendments_check_ins_added_details_together
    check (
      (amendment_added_at is null) = (amendment_type is null)
      and (amendment_added_at is null) = (moisture is null)
      and (amendment_added_at is null) = (source is null)
      and (amendment_added_at is null) = (amendment_amount_in_kg is null)
      and (amendment_added_at is null) = (coverage is null)
    ),
  -- the same "iff" rules as the practice; coalesce because the sub-form can be empty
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

-- ownership through check_ins -> practices -> areas -> farms. No UPDATE/DELETE: a check-in is not editable.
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

-- inserts both rows in one transaction; takes the id from the payload (the controller uploads the photos first).
-- The trigger on check_ins rejects finished practices, dates before the start and double planting.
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
