-- Same rules as before; the messages now say which dates are involved.
-- The controller still recognizes the "is finished" text to answer 409.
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
  -- planting is reported once: only while the practice itself has no planting date
  if new.planted_at is not null and v_practice.planted_at is not null then
    raise exception 'plantedAt: the crop was already reported as planted on % when the practice started', v_practice.planted_at::date using errcode = 'P0001';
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
begin
  select checked_at into v_checked_at from public.check_ins where id = new.check_in_id;
  if new.mulch_added_at is not null and new.mulch_added_at > v_checked_at then
    raise exception 'mulchAddedAt (%) can''t be after the check-in date (checkedAt %)', new.mulch_added_at, v_checked_at using errcode = 'P0001';
  end if;
  return new;
end;
$$;
