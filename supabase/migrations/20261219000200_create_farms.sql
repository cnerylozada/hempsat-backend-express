-- farms: a farmer's land. parcel_id is the official land registry id (unique across all farms when given).

create table public.farms (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null references public.users (id),
  name        text,
  country     text not null,
  address     text not null,
  parcel_id   text,
  area        text,
  boundaries  jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint farms_parcel_id_unique unique (parcel_id)
);

alter table public.farms enable row level security;

create policy "users can read own farms"
  on public.farms for select
  using ((auth.jwt() ->> 'sub') = user_id);

create policy "users can insert own farms"
  on public.farms for insert
  with check ((auth.jwt() ->> 'sub') = user_id);
