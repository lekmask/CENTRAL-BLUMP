-- Require a verified MFA assurance level for all CENTRAL BLOMP OWNER operations.
-- Existing active memberships are preserved; users without AAL2 simply cannot
-- exercise OWNER-only functions until they complete MFA enrollment.
create or replace function public.is_blump_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
     and coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and exists (
       select 1
       from blump_private.owner_memberships m
       where m.user_id = auth.uid()
         and m.status = 'active'
         and m.role = 'owner'
     );
$$;

revoke all on function public.is_blump_owner() from public, anon;
grant execute on function public.is_blump_owner() to authenticated;
