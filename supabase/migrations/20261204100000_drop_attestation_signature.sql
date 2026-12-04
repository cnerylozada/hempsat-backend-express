-- Attestation (signing records with the wallet) is postponed until account abstraction is in place.
-- Drop the column everywhere; re-add it (and put it back in the two functions) when signing is built.

alter table public.areas drop column attestation_signature;
alter table public.practices drop column attestation_signature;
alter table public.check_ins drop column attestation_signature;

-- same functions as before, without attestation_signature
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
    area_id, type, crop, planted_at, started_at,
    tillage_times, tillage_area, tillage_practice,
    fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_material, burn_material_other, burn_area
  )
  select
    area_id, 'mulching', crop, planted_at, started_at,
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
    practice_id, practice_type, checked_at, planted_at,
    tillage_at, tillage_times, tillage_area, tillage_practice,
    fertilizer_at, fertilizer_type, fertilizer_amount_in_kg, fertilizer_other,
    burn_at, burn_material, burn_material_other, burn_area
  )
  select
    practice_id, 'mulching', checked_at, planted_at,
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
