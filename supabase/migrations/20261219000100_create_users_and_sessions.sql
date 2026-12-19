-- users: one row per wallet. The backend signs the JWT itself (sub = id), so RLS compares auth.jwt() ->> 'sub'.
-- inquiry_id is the identity verification inquiry; national_id is the farmer's document number.

create table public.users (
  id           text primary key,
  first_name   text,
  last_name    text,
  avatar_url   text,
  inquiry_id   text,
  national_id  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),

  constraint users_inquiry_id_unique unique (inquiry_id),
  constraint users_national_id_unique unique (national_id)
);

alter table public.users enable row level security;

create policy "users can read own record"
  on public.users for select
  using ((auth.jwt() ->> 'sub') = id);

create policy "users can insert own record"
  on public.users for insert
  with check ((auth.jwt() ->> 'sub') = id);

create policy "users can update own record"
  on public.users for update
  using ((auth.jwt() ->> 'sub') = id);

-- sessions: one row per issued JWT (id = jti), so sign-out can revoke a token before it expires.
create table public.sessions (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null references public.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);

alter table public.sessions enable row level security;

create policy "users can read own sessions"
  on public.sessions for select
  using ((auth.jwt() ->> 'sub') = user_id);

create policy "users can insert own sessions"
  on public.sessions for insert
  with check ((auth.jwt() ->> 'sub') = user_id);

create policy "users can delete own sessions"
  on public.sessions for delete
  using ((auth.jwt() ->> 'sub') = user_id);
