-- Traceability: each record's canonical hash is written on chain by the farmer's smart account
-- (FarmRecords.record(recordId, canonicalHash), sent from the frontend), and the tx hash is stored back
-- here as `signature`. Anyone can later rebuild the hash from the row + photos and compare it on chain.

-- canonical_templates: which fields of a table go into its canonical hash, in order.
-- `images: true` adds the sorted sha256 of the record's photos, so a swapped photo breaks the match.
-- Changing a template breaks every hash made with the old one: add a new row/version instead.
create table public.canonical_templates (
  id          uuid primary key default gen_random_uuid(),
  table_name  text not null,
  template    jsonb not null,
  created_at  timestamptz not null default now()
);

alter table public.canonical_templates add constraint canonical_templates_table_name_unique unique (table_name);

alter table public.canonical_templates enable row level security;

-- public data: the frontend and any auditor need it to rebuild hashes
create policy "anyone can read canonical templates"
  on public.canonical_templates for select
  using (true);

-- areas: every column that is part of the baseline claim; not created_at/updated_at/signature
insert into public.canonical_templates (table_name, template)
values (
  'areas',
  '{
    "table": "areas",
    "fields": [
      "id", "farm_id", "name", "description", "boundaries", "crop",
      "tillage_times", "tillage_area", "tillage_practice", "months_under_practice",
      "irrigated", "residue_management",
      "fertilizer_type", "fertilizer_other", "fertilizer_yearly_amount_in_kg",
      "added_amendments", "grew_cover_crops"
    ],
    "images": true
  }'::jsonb
);

-- signature: the hash of the tx that recorded the area's canonical hash on chain. Null until then.
alter table public.areas add column signature text;
alter table public.areas add constraint areas_signature_tx_hash check (signature ~ '^0x[0-9a-f]{64}$');

-- Records are not editable: the only update users can do is set the signature, once.
-- The grant limits updates to that column; the policy limits them to own, unsigned areas.
revoke update on public.areas from anon, authenticated;
grant update (signature) on public.areas to anon, authenticated;

create policy "users can sign own unsigned areas"
  on public.areas for update
  using (
    signature is null
    and exists (
      select 1 from public.farms
      where farms.id = areas.farm_id
      and farms.user_id = (select auth.uid())
    )
  )
  -- explicit: without it the USING clause (signature is null) would also apply to the new row
  with check (
    exists (
      select 1 from public.farms
      where farms.id = areas.farm_id
      and farms.user_id = (select auth.uid())
    )
  );
