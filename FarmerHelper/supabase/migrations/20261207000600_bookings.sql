-- ============================================================
-- FarmHelper migration 006 — bookings (FR-09, demo slice)
-- ============================================================
-- Demo slice of the booking lifecycle:
--   Requested -> Accepted | Declined | Cancelled
--   (Counter, Expired, Completed, Disputed come later.)
--
-- * Price is snapshotted at request time (FR-09.8).
-- * Expiry is evaluated when reading: expires_at < now() => Expired.
--   No pg_cron dependency for the demo.
-- * Provider phone is NOT exposed publicly. `booking_contact()` returns it
--   only to the farmer who owns an Accepted booking (decision D-21).
-- ============================================================

set search_path = public, extensions;

create table if not exists public.bookings (
  id               uuid primary key default gen_random_uuid(),
  farmer_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider_id      text not null references public.providers(id) on delete cascade,
  service_type     text not null check (service_type in ('tractor', 'sprayer', 'seed')),
  seed_type        text,
  quantity         numeric not null check (quantity > 0),
  land_id          uuid references public.lands(id) on delete set null,
  distance_km      numeric,
  service_cost_tk  numeric,
  travel_cost_tk   numeric,
  total_cost_tk    numeric,
  price_snapshot   jsonb not null default '{}'::jsonb,
  farmer_name      text,
  note             text,
  status           text not null default 'Requested'
                   check (status in ('Requested', 'Accepted', 'Declined', 'Cancelled', 'Expired', 'Completed')),
  created_at       timestamptz not null default now(),
  responded_at     timestamptz,
  expires_at       timestamptz not null default now() + interval '24 hours'
);

alter table public.bookings alter column farmer_id set default auth.uid();

create index if not exists bookings_farmer_idx
  on public.bookings (farmer_id, created_at desc);
create index if not exists bookings_provider_idx
  on public.bookings (provider_id, created_at desc);

alter table public.bookings enable row level security;

drop policy if exists "farmer reads own bookings" on public.bookings;
drop policy if exists "farmer creates own bookings" on public.bookings;
drop policy if exists "farmer cancels requested booking" on public.bookings;
drop policy if exists "provider reads own bookings" on public.bookings;
drop policy if exists "provider responds to booking" on public.bookings;

-- ---- farmer ----
create policy "farmer reads own bookings" on public.bookings
  for select using (farmer_id = auth.uid());

create policy "farmer creates own bookings" on public.bookings
  for insert with check (farmer_id = auth.uid() and status = 'Requested');

create policy "farmer cancels requested booking" on public.bookings
  for update
  using (farmer_id = auth.uid() and status = 'Requested')
  with check (farmer_id = auth.uid() and status = 'Cancelled');

-- ---- provider (owner of the provider row) ----
create policy "provider reads own bookings" on public.bookings
  for select using (
    exists (
      select 1 from public.providers p
      where p.id = bookings.provider_id and p.owner_id = auth.uid()
    )
  );

create policy "provider responds to booking" on public.bookings
  for update
  using (
    status = 'Requested'
    and exists (
      select 1 from public.providers p
      where p.id = bookings.provider_id and p.owner_id = auth.uid()
    )
  )
  with check (
    status in ('Accepted', 'Declined')
    and exists (
      select 1 from public.providers p
      where p.id = bookings.provider_id and p.owner_id = auth.uid()
    )
  );

-- Column-level grants keep clients from editing prices/ownership.
-- Supabase's default table grants to anon/authenticated must be revoked first,
-- otherwise these column grants would have no effect.
revoke insert, update, delete on public.bookings from anon, authenticated;

grant select on public.bookings to authenticated;
grant insert (provider_id, service_type, seed_type, quantity, land_id,
              distance_km, service_cost_tk, travel_cost_tk, total_cost_tk,
              price_snapshot, farmer_name, note)
  on public.bookings to authenticated;
grant update (status, responded_at) on public.bookings to authenticated;

-- Provider contact, revealed only to the farmer after acceptance.
create or replace function public.booking_contact(p_booking_id uuid)
returns table (provider_name text, provider_phone text, provider_lat double precision, provider_lng double precision)
language sql stable
security definer
set search_path = public
as $$
  select p.name, up.phone, p.lat, p.lng
  from public.bookings b
  join public.providers p on p.id = b.provider_id
  left join public.user_profiles up on up.id = p.owner_id
  where b.id = p_booking_id
    and b.farmer_id = auth.uid()
    and b.status = 'Accepted'
  limit 1;
$$;

grant execute on function public.booking_contact(uuid) to authenticated;
