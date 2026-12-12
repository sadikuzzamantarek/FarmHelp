-- ============================================================
-- FarmHelper migration 008 — provider owner role (R0.3a follow-up)
-- ============================================================
-- Publishing a provider should also mark the account as a provider owner.
-- The client cannot write `user_profiles.roles` (deliberately revoked), so a
-- security-definer trigger owns that transition.
--
-- Idempotent: safe to re-run.
-- ============================================================

set search_path = public, extensions;

create or replace function public.grant_provider_owner_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.user_profiles
     set roles = case
           when 'provider_owner' = any(roles) then roles
           else array_append(roles, 'provider_owner')
         end,
         updated_at = now()
   where id = new.owner_id;
  return new;
end;
$$;

drop trigger if exists providers_grant_owner_role on public.providers;

create trigger providers_grant_owner_role
  after insert or update of owner_id on public.providers
  for each row
  when (new.owner_id is not null)
  execute function public.grant_provider_owner_role();

-- Backfill accounts that already own a provider row.
update public.user_profiles p
   set roles = array_append(p.roles, 'provider_owner'),
       updated_at = now()
 where exists (
         select 1 from public.providers pr where pr.owner_id = p.id
       )
   and not ('provider_owner' = any(p.roles));
