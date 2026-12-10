-- ============================================================
-- FarmHelper migration 007 — provider self-serve (FR-14 MVP, R0.3a)
-- ============================================================
-- A signed-in account can create a provider profile, publish one offer per
-- service, and toggle availability — without running a script.
--
-- Idempotent: safe to re-run on the live demo project.
--
-- New in this migration:
--   * providers: description, address, languages, years_experience,
--     service_radius_km, published, created_at, updated_at
--   * new providers get a generated text id and start as drafts
--   * owner-only insert/update RLS; public reads hide drafts
--   * provider_services: min_charge, notes + owner RLS
--
-- Why no RPC change is needed: nearby_providers / nearby_providers_road are
-- security invoker, so the new "public read providers" policy already hides
-- drafts during matching.
-- ============================================================

set search_path = public, extensions;

-- ------------------------------------------------------------
-- 1. Provider profile + publish state
-- ------------------------------------------------------------

alter table public.providers
  add column if not exists description      text,
  add column if not exists address          text,
  add column if not exists languages        text[] not null default array['bn', 'en']::text[],
  add column if not exists years_experience integer,
  add column if not exists service_radius_km numeric not null default 15,
  add column if not exists published        boolean not null default true,
  add column if not exists created_at       timestamptz not null default now(),
  add column if not exists updated_at       timestamptz not null default now();

-- Seeded providers stay visible. Rows created after this migration become
-- drafts until the owner publishes them.
alter table public.providers alter column id       set default gen_random_uuid()::text;
alter table public.providers alter column published set default false;
alter table public.providers alter column owner_id  set default auth.uid();

-- Keep updated_at honest even if a client forgets to send it.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists providers_set_updated_at on public.providers;
create trigger providers_set_updated_at
  before update on public.providers
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 2. Offer extras (FR-14.3 / FR-14.6)
-- ------------------------------------------------------------

alter table public.provider_services
  add column if not exists min_charge numeric,
  add column if not exists notes      text;

-- ------------------------------------------------------------
-- 3. RLS + grants — providers
-- ------------------------------------------------------------
-- Supabase grants ALL on public tables to anon/authenticated by default.
-- Revoke the blanket writes first so the column grants below are real.

revoke insert, update, delete on public.providers from anon, authenticated;

drop policy if exists "public read providers" on public.providers;
drop policy if exists "owner creates provider" on public.providers;
drop policy if exists "owner updates provider" on public.providers;

-- Farmers see published providers; owners always see their own (drafts too).
create policy "public read providers" on public.providers
  for select using (published = true or owner_id = auth.uid());

create policy "owner creates provider" on public.providers
  for insert with check (owner_id = auth.uid() and published = false);

create policy "owner updates provider" on public.providers
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- `id` is defaulted, `owner_id` comes from the default, `published` is forced
-- to false by the policy — so none of them may be sent by the client.
grant insert (name, lat, lng, description, address, languages,
              years_experience, service_radius_km)
  on public.providers to authenticated;

grant update (name, lat, lng, description, address, languages,
              years_experience, service_radius_km, published)
  on public.providers to authenticated;

-- ------------------------------------------------------------
-- 4. RLS + grants — provider_services
-- ------------------------------------------------------------

revoke insert, update, delete on public.provider_services from anon, authenticated;

drop policy if exists "public read services" on public.provider_services;
drop policy if exists "owner inserts services" on public.provider_services;
drop policy if exists "owner updates services" on public.provider_services;
drop policy if exists "owner deletes services" on public.provider_services;

create policy "public read services" on public.provider_services
  for select using (
    exists (
      select 1 from public.providers p
      where p.id = provider_services.provider_id
        and (p.published = true or p.owner_id = auth.uid())
    )
  );

create policy "owner inserts services" on public.provider_services
  for insert with check (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  );

create policy "owner updates services" on public.provider_services
  for update using (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  );

create policy "owner deletes services" on public.provider_services
  for delete using (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and p.owner_id = auth.uid()
    )
  );

grant insert (provider_id, service_type, price, available, min_charge, notes, seed_varieties)
  on public.provider_services to authenticated;

grant update (price, available, min_charge, notes, seed_varieties)
  on public.provider_services to authenticated;

grant delete on public.provider_services to authenticated;
