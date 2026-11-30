-- 20261114120000 dropped the compost_manure_* columns from check_ins, but create_mulching_check_in
-- (from 20261114110000) still inserted them, so every call would fail. Same function, without compost.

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
    practice_id, practice_type, checked_at, planted_at, attestation_signature,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  )
  select
    practice_id, 'mulching', checked_at, planted_at, attestation_signature,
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
