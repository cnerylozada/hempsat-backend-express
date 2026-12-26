-- Dates must follow the practice's timeline: start -> check-ins -> closure.
-- These rules compare with saved rows, so they live here (the API schemas only see the request body).
-- Days are compared, not times: tilling on the day the practice starts is valid.
-- P0001 = the controllers answer 400 with the message.

-- runs for every check-in, including the closing one (create_practice_closure)
create or replace function public.check_in_matches_practice()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_practice public.practices;
  v_start    date;
  v_last     date;
begin
  select * into v_practice from public.practices where id = new.practice_id;
  v_start := v_practice.started_at::date;

  if v_practice.finished_at is not null then
    raise exception 'practice % is finished: no more check-ins can be added', new.practice_id using errcode = 'P0001';
  end if;
  if new.checked_at::date < v_start then
    raise exception 'checkedAt (%) is before the practice started (%)', new.checked_at::date, v_start using errcode = 'P0001';
  end if;

  select max(checked_at)::date into v_last from public.check_ins where practice_id = new.practice_id;
  if new.checked_at::date < v_last then
    raise exception 'checkedAt (%) is before the last check-in (%)', new.checked_at::date, v_last using errcode = 'P0001';
  end if;

  if new.planted_at is not null and v_practice.planted_at is not null then
    raise exception 'plantedAt: the crop was already reported as planted on % when the practice started', v_practice.planted_at::date using errcode = 'P0001';
  end if;
  if new.planted_at::date < v_start then
    raise exception 'plantedAt (%) is before the practice started (%)', new.planted_at::date, v_start using errcode = 'P0001';
  end if;
  if new.tillage_at::date < v_start then
    raise exception 'tillage.at (%) is before the practice started (%)', new.tillage_at::date, v_start using errcode = 'P0001';
  end if;
  if new.fertilizer_at::date < v_start then
    raise exception 'fertilizer.at (%) is before the practice started (%)', new.fertilizer_at::date, v_start using errcode = 'P0001';
  end if;
  if new.burn_at::date < v_start then
    raise exception 'burning.at (%) is before the practice started (%)', new.burn_at::date, v_start using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.mulching_check_in_added_at_not_after_check_in()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_checked_at timestamptz;
  v_started_at timestamptz;
begin
  select check_ins.checked_at, practices.started_at into v_checked_at, v_started_at
  from public.check_ins
  join public.practices on practices.id = check_ins.practice_id
  where check_ins.id = new.check_in_id;

  if new.mulch_added_at > v_checked_at then
    raise exception 'mulchAddedAt (%) can''t be after the check-in date (checkedAt %)', new.mulch_added_at, v_checked_at using errcode = 'P0001';
  end if;
  if new.mulch_added_at::date < v_started_at::date then
    raise exception 'mulchAddedAt (%) is before the practice started (%)', new.mulch_added_at::date, v_started_at::date using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.organic_amendments_check_in_added_at_not_after_check_in()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_checked_at timestamptz;
  v_started_at timestamptz;
begin
  select check_ins.checked_at, practices.started_at into v_checked_at, v_started_at
  from public.check_ins
  join public.practices on practices.id = check_ins.practice_id
  where check_ins.id = new.check_in_id;

  if new.amendment_added_at > v_checked_at then
    raise exception 'amendmentAddedAt (%) can''t be after the check-in date (checkedAt %)', new.amendment_added_at, v_checked_at using errcode = 'P0001';
  end if;
  if new.amendment_added_at::date < v_started_at::date then
    raise exception 'amendmentAddedAt (%) is before the practice started (%)', new.amendment_added_at::date, v_started_at::date using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- planting is reported when the practice starts or in a check-in
create or replace function public.closure_harvest_not_before_planting()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_planted date;
begin
  select coalesce(
    (select planted_at from public.practices where id = new.practice_id),
    (select min(planted_at) from public.check_ins where practice_id = new.practice_id)
  )::date into v_planted;

  if new.harvest_at::date < v_planted then
    raise exception 'harvestAt (%) is before the crop was planted (%)', new.harvest_at::date, v_planted using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger practice_closures_harvest_not_before_planting
  before insert on public.practice_closures
  for each row execute function public.closure_harvest_not_before_planting();
