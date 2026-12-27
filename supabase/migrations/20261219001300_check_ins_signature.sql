-- signature: the hash of the tx that recorded the check-in's canonical hash on chain. Null until then.
-- Used by closures for now: the closing check-in + its closure are hashed together ("practice_closures" template).
alter table public.check_ins add column signature text;
alter table public.check_ins add constraint check_ins_signature_tx_hash check (signature ~ '^0x[0-9a-f]{64}$');

-- Same as areas: the only update users can do is set the signature, once.
-- The grant limits updates to that column; the policy limits them to own, unsigned check-ins.
revoke update on public.check_ins from anon, authenticated;
grant update (signature) on public.check_ins to anon, authenticated;

create policy "users can sign own unsigned check-ins"
  on public.check_ins for update
  using (
    signature is null
    and exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = check_ins.practice_id
      and farms.user_id = (select auth.uid())
    )
  )
  -- explicit: without it the USING clause (signature is null) would also apply to the new row
  with check (
    exists (
      select 1 from public.practices
      join public.areas on areas.id = practices.area_id
      join public.farms on farms.id = areas.farm_id
      where practices.id = check_ins.practice_id
      and farms.user_id = (select auth.uid())
    )
  );
