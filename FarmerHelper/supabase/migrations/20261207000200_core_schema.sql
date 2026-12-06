-- ============================================================
-- FarmHelper migration 002 — providers + provider services
-- ============================================================
-- Supersedes `supabase/schema.sql` (kept in the repo as history).
-- Idempotent: safe to re-run on the existing demo project.
--
-- New in this migration:
--   * providers.owner_id  -> links a provider row to an auth user
--   * nearby_providers()  -> explicit search_path + grant
-- ============================================================

set search_path = public, extensions;

create extension if not exists postgis with schema extensions;

-- Providers = real world coordinates (lat/lng).
create table if not exists public.providers (
  id   text primary key,
  name text not null,
  lat  double precision not null,
  lng  double precision not null,
  geog geography(point, 4326) generated always as
       (st_setsrid(st_makepoint(lng, lat), 4326)::geography) stored
);

-- Ownership: a provider row can be claimed by one auth user (FR-14).
alter table public.providers
  add column if not exists owner_id uuid;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'providers_owner_id_fkey'
  ) then
    alter table public.providers
      add constraint providers_owner_id_fkey
      foreign key (owner_id) references auth.users(id) on delete set null;
  end if;
end $$;

create index if not exists providers_geog_idx
  on public.providers using gist (geog);
create index if not exists providers_owner_idx
  on public.providers (owner_id);

-- One row per (provider, service).
create table if not exists public.provider_services (
  provider_id  text references public.providers(id) on delete cascade,
  service_type text not null check (service_type in ('tractor', 'sprayer', 'seed')),
  price        numeric not null, -- per kg (seed) or per acre (tractor/sprayer)
  available    boolean not null default true,
  -- Seed only: { "potato": { "price_per_kg": 85, "available": true }, ... }
  seed_varieties jsonb,
  primary key (provider_id, service_type)
);

-- Older projects created the table before seed varieties existed.
alter table public.provider_services
  add column if not exists seed_varieties jsonb;

-- Radius query + Haversine-scale distance (same formula as
-- utils/geoEngine.haversineKm) in a single call.
create or replace function public.nearby_providers(
  p_lat double precision,
  p_lng double precision,
  p_radius_km double precision,
  p_service text
) returns table (
  id text,
  name text,
  lat double precision,
  lng double precision,
  distance_km double precision,
  price numeric,
  available boolean
) language sql stable
set search_path = public, extensions
as $$
  select p.id, p.name, p.lat, p.lng,
         st_distancesphere(st_makepoint(p.lng, p.lat), st_makepoint(p_lng, p_lat)) / 1000.0 as distance_km,
         s.price, s.available
  from public.providers p
  join public.provider_services s on s.provider_id = p.id
  where s.service_type = p_service
    and s.available = true
    and st_distancesphere(st_makepoint(p.lng, p.lat), st_makepoint(p_lng, p_lat)) <= p_radius_km * 1000
  order by 5;
$$;

-- Minimal demo access (read-only). Booking RLS is added in migration 006.
alter table public.providers enable row level security;
alter table public.provider_services enable row level security;

drop policy if exists "public read providers" on public.providers;
drop policy if exists "public read services" on public.provider_services;

create policy "public read providers" on public.providers
  for select using (true);
create policy "public read services" on public.provider_services
  for select using (true);

grant execute on function public.nearby_providers to anon, authenticated;
