-- ============================================================
-- FarmHelper migration 001 — extensions
-- ============================================================
-- Supabase projects ship PostGIS and pgRouting inside the
-- `extensions` schema. These statements are no-ops when the
-- extensions already exist, so this file is safe on both a
-- fresh database and the existing demo project.
-- ============================================================

create schema if not exists extensions;

create extension if not exists postgis with schema extensions;
create extension if not exists pgrouting with schema extensions;

-- Every later migration / RPC assumes these schemas resolve.
set search_path = public, extensions;
