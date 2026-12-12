-- 2026-12-13
-- Persist which distance source produced a booking's snapshot.
--
-- Before this migration the booking form only wrote `distance_kind` inside
-- `price_snapshot`, so the farmer list had to guess "by road" from a prop and
-- lost the label after a reload. UI-16 in docs/progress.md.

alter table public.bookings
  add column if not exists distance_kind text;

alter table public.bookings
  drop constraint if exists bookings_distance_kind_check;

alter table public.bookings
  add constraint bookings_distance_kind_check
  check (distance_kind is null or distance_kind in ('road', 'haversine'));

comment on column public.bookings.distance_kind is
  'Distance source used when the request was created: road or haversine (straight line).';

-- Migration 006 granted INSERT on an explicit column list, so a new column is
-- not writable until it is granted. Without this the client gets
-- "permission denied for table bookings" (42501) on every request.
grant insert (distance_kind) on public.bookings to authenticated;
