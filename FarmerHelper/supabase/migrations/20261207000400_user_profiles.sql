-- ============================================================
-- FarmHelper migration 004 — user profiles (FR-08 minimal)
-- ============================================================
-- Auth for the prototype is email + password (decision 2026-12-07).
-- Phone OTP stays planned once an SMS provider is budgeted.
--
-- * user_profiles.id mirrors auth.users.id
-- * a trigger creates the profile row on sign-up
-- * users may read/update their own profile only
-- * `roles` is NOT writable by the user (prevents self-promotion)
-- ============================================================

set search_path = public, extensions;

create table if not exists public.user_profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  name       text,
  phone      text,
  language   text not null default 'en' check (language in ('en', 'bn')),
  roles      text[] not null default array['farmer']::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "own profile read" on public.user_profiles;
drop policy if exists "own profile update" on public.user_profiles;

create policy "own profile read" on public.user_profiles
  for select using (auth.uid() = id);

-- A user can edit their own profile. Column grants below stop them from
-- changing `roles`.
create policy "own profile update" on public.user_profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Supabase grants ALL on public tables to anon/authenticated by default.
-- Remove the table-level write grants so the column grants below are real:
-- a user must never be able to rewrite their own `roles`.
revoke insert, update, delete on public.user_profiles from anon, authenticated;

grant select on public.user_profiles to authenticated;
grant update (name, phone, language) on public.user_profiles to authenticated;

-- Create the profile automatically for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_profiles (id, name, phone)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data->>'name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Farmer'
    ),
    nullif(new.raw_user_meta_data->>'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
