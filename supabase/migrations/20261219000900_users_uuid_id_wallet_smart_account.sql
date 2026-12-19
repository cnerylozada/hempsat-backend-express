-- users.id becomes a uuid; the wallet moves to its own column, and smart_account is the account
-- abstraction address credits are minted to (null until it exists). The JWT's sub is now users.id,
-- so policies compare with auth.uid(). Users are created at sign-in by the backend's admin client
-- (the id doesn't exist before), so there is no insert policy.
-- Written for empty tables: the type changes don't convert existing rows.

-- policies that read users.id / sessions.user_id / farms.user_id block the type change
drop policy "users can read own record" on public.users;
drop policy "users can insert own record" on public.users;
drop policy "users can update own record" on public.users;
drop policy "users can read own sessions" on public.sessions;
drop policy "users can insert own sessions" on public.sessions;
drop policy "users can delete own sessions" on public.sessions;
drop policy "users can read own farms" on public.farms;
drop policy "users can insert own farms" on public.farms;
drop policy "users can read own areas" on public.areas;
drop policy "users can insert own areas" on public.areas;
drop policy "users can read own practices" on public.practices;
drop policy "users can insert own practices" on public.practices;
drop policy "users can read own check-ins" on public.check_ins;
drop policy "users can insert own check-ins" on public.check_ins;
drop policy "users can read own mulching practices" on public.mulching_practices;
drop policy "users can insert own mulching practices" on public.mulching_practices;
drop policy "users can read own mulching check-ins" on public.mulching_check_ins;
drop policy "users can insert own mulching check-ins" on public.mulching_check_ins;
drop policy "users can read own organic amendments practices" on public.organic_amendments_practices;
drop policy "users can insert own organic amendments practices" on public.organic_amendments_practices;
drop policy "users can read own organic amendments check-ins" on public.organic_amendments_check_ins;
drop policy "users can insert own organic amendments check-ins" on public.organic_amendments_check_ins;
drop policy "users can read own practice closures" on public.practice_closures;

alter table public.farms drop constraint farms_user_id_fkey;
alter table public.sessions drop constraint sessions_user_id_fkey;

alter table public.users
  alter column id type uuid using id::uuid,
  alter column id set default gen_random_uuid(),
  add column wallet text not null,
  add column smart_account text;

alter table public.users add constraint users_wallet_unique unique (wallet);
alter table public.users add constraint users_smart_account_unique unique (smart_account);
alter table public.users add constraint users_wallet_lowercase check (wallet = lower(wallet));
alter table public.users add constraint users_smart_account_lowercase check (smart_account = lower(smart_account));

alter table public.farms alter column user_id type uuid using user_id::uuid;
alter table public.sessions alter column user_id type uuid using user_id::uuid;

alter table public.farms
  add constraint farms_user_id_fkey foreign key (user_id) references public.users (id);
alter table public.sessions
  add constraint sessions_user_id_fkey foreign key (user_id) references public.users (id) on delete cascade;

-- policies, same as before with auth.uid() (= sub as uuid)
create policy "users can read own record"
  on public.users for select
  using ((select auth.uid()) = id);

create policy "users can update own record"
  on public.users for update
  using ((select auth.uid()) = id);

create policy "users can read own sessions"
  on public.sessions for select
  using ((select auth.uid()) = user_id);

create policy "users can insert own sessions"
  on public.sessions for insert
  with check ((select auth.uid()) = user_id);

create policy "users can delete own sessions"
  on public.sessions for delete
  using ((select auth.uid()) = user_id);

create policy "users can read own farms"
  on public.farms for select
  using ((select auth.uid()) = user_id);

create policy "users can insert own farms"
  on public.farms for insert
  with check ((select auth.uid()) = user_id);

create policy "users can read own areas"
  on public.areas for select
  using (
    exists (
      select 1 from public.farms
      where farms.id = areas.farm_id
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can insert own areas"
  on public.areas for insert
  with check (
    exists (
      select 1 from public.farms
      where farms.id = areas.farm_id
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can read own practices"
  on public.practices for select
  using (
    exists (
      select 1 from public.areas
      join public.farms on farms.id = areas.farm_id
      where areas.id = practices.area_id
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can insert own practices"
  on public.practices for insert
  with check (
    exists (
      select 1 from public.areas
      join public.farms on farms.id = areas.farm_id
      where areas.id = practices.area_id
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can read own check-ins"
  on public.check_ins for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = check_ins.practice_id
      and farms.user_id = (select auth.uid())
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
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can read own mulching practices"
  on public.mulching_practices for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = mulching_practices.practice_id
      and farms.user_id = (select auth.uid())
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
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can read own mulching check-ins"
  on public.mulching_check_ins for select
  using (
    exists (
      select 1 from public.check_ins
      join public.practices on practices.id = check_ins.practice_id
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where check_ins.id = mulching_check_ins.check_in_id
      and farms.user_id = (select auth.uid())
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
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can read own organic amendments practices"
  on public.organic_amendments_practices for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = organic_amendments_practices.practice_id
      and farms.user_id = (select auth.uid())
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
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can read own organic amendments check-ins"
  on public.organic_amendments_check_ins for select
  using (
    exists (
      select 1 from public.check_ins
      join public.practices on practices.id = check_ins.practice_id
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where check_ins.id = organic_amendments_check_ins.check_in_id
      and farms.user_id = (select auth.uid())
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
      and farms.user_id = (select auth.uid())
    )
  );

create policy "users can read own practice closures"
  on public.practice_closures for select
  using (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = practice_closures.practice_id
      and farms.user_id = (select auth.uid())
    )
  );

-- Storage policies are unchanged: they compare the first folder with auth.jwt() ->> 'sub', which is
-- now the user id as text, so photo paths become {userId}/... without a policy change.

-- create_practice_closure compared farms.user_id with the text sub: same body, now with auth.uid().
create or replace function public.create_practice_closure(p_check_in jsonb, p_closure jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_practice_id uuid := (p_check_in ->> 'practice_id')::uuid;
  v_finished_at timestamptz := (p_check_in ->> 'checked_at')::timestamptz;
  v_practice    public.practices;
  v_last        timestamptz;
  v_harvest_at  timestamptz := (p_closure ->> 'harvest_at')::timestamptz;
  v_check_in_id uuid;
begin
  select practices.* into v_practice
  from public.practices
  join public.areas on areas.id = practices.area_id
  join public.farms on farms.id = areas.farm_id
  where practices.id = v_practice_id
  and farms.user_id = auth.uid()
  for update of practices;

  if not found then
    raise exception 'practice not found' using errcode = 'P0002';
  end if;
  if v_practice.finished_at is not null then
    raise exception 'practice % is finished: it can''t be finished again', v_practice_id using errcode = 'P0001';
  end if;
  if v_finished_at > now() then
    raise exception 'finishedAt (%) can''t be in the future', v_finished_at using errcode = 'P0001';
  end if;

  select max(checked_at) into v_last from public.check_ins where practice_id = v_practice_id;
  if v_last is not null and v_finished_at < v_last then
    raise exception 'finishedAt (%) is before the last check-in (%)', v_finished_at, v_last using errcode = 'P0001';
  end if;

  if v_harvest_at is not null and (v_harvest_at > v_finished_at or v_harvest_at < v_practice.started_at) then
    raise exception 'harvestAt (%) must be between the start (%) and finishedAt (%)', v_harvest_at, v_practice.started_at, v_finished_at using errcode = 'P0001';
  end if;

  -- the check_ins trigger still checks the dates against the start (the practice is not finished yet)
  insert into public.check_ins (
    id, practice_id, practice_type, checked_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  )
  select
    id, practice_id, v_practice.type, checked_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  from jsonb_populate_record(null::public.check_ins, p_check_in)
  returning id into v_check_in_id;

  insert into public.practice_closures (practice_id, check_in_id, end_reason, harvest_at, harvest_amount_in_kg)
  select v_practice_id, v_check_in_id, end_reason, harvest_at, harvest_amount_in_kg
  from jsonb_populate_record(null::public.practice_closures, p_closure);

  update public.practices set finished_at = v_finished_at where id = v_practice_id;

  return v_practice_id;
end;
$$;
