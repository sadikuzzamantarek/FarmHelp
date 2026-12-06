-- ============================================================
-- FarmHelper migration 005 — saved lands (FR-19, MVP slice)
-- ============================================================
-- MVP scope for the Monday demo: point + typed area + name.
-- Polygon drawing, marks, photos and crop history come later
-- (FR-19.1/19.3/19.4); the columns are additive, so no rewrite
-- is needed when they land.
--
-- RLS: a land belongs to exactly one auth user.
-- FR-19.7 (provider reads the land for an accepted booking) is
-- deferred until the booking/job flow exists.
-- ============================================================

set search_path = public, extensions;

create table if not exists public.lands (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null check (length(btrim(name)) between 1 and 60),
  lat          double precision not null check (lat between 20.5 and 26.8),
  lng          double precision not null check (lng between 88.0 and 92.8),
  area_acres   numeric not null check (area_acres > 0 and area_acres <= 10000),
  display_unit text not null default 'acre'
               check (display_unit in ('acre', 'decimal', 'bigha', 'hectare')),
  attributes   jsonb not null default '{}'::jsonb,
  archived     boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Existing installs: keep the owner default even when the table already exists.
alter table public.lands alter column owner_id set default auth.uid();

create index if not exists lands_owner_idx
  on public.lands (owner_id) where archived = false;

alter table public.lands enable row level security;

drop policy if exists "owner reads lands" on public.lands;
drop policy if exists "owner inserts lands" on public.lands;
drop policy if exists "owner updates lands" on public.lands;
drop policy if exists "owner deletes lands" on public.lands;

create policy "owner reads lands" on public.lands
  for select using (owner_id = auth.uid());
create policy "owner inserts lands" on public.lands
  for insert with check (owner_id = auth.uid());
create policy "owner updates lands" on public.lands
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "owner deletes lands" on public.lands
  for delete using (owner_id = auth.uid());

-- Same default-privilege caveat as user_profiles: revoke the blanket grant and
-- hand back only the columns a land owner should edit (never `owner_id`).
revoke insert, update, delete on public.lands from anon, authenticated;
grant select, delete on public.lands to authenticated;
grant insert (name, lat, lng, area_acres, display_unit, attributes)
  on public.lands to authenticated;
grant update (name, lat, lng, area_acres, display_unit, attributes, archived, updated_at)
  on public.lands to authenticated;
