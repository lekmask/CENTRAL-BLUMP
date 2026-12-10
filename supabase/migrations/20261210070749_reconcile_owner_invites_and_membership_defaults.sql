-- Reconcile CENTRAL BLUMP's live OWNER-invite objects into the versioned schema.
-- Forward-only and additive: preserves all existing invite and membership rows.
-- Apply only to the dedicated CENTRAL BLUMP Supabase project.

begin;

-- Keep the default fail-closed. Existing rows are not changed.
alter table blump_private.owner_memberships
  alter column status set default 'invited';

create table if not exists blump_private.owner_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text not null default 'owner'
    check (role in ('owner','administrator','operator','agent','viewer')),
  status text not null default 'pending'
    check (status in ('pending','claimed','revoked','expired')),
  created_at timestamptz not null default now(),
  claimed_user_id uuid references auth.users(id) on delete restrict,
  claimed_at timestamptz
);

alter table blump_private.owner_invites enable row level security;
revoke all on blump_private.owner_invites from public, anon, authenticated;
grant select, insert, update, delete on blump_private.owner_invites to service_role;

create unique index if not exists owner_invites_pending_email_uidx
  on blump_private.owner_invites (lower(email))
  where status = 'pending';

create or replace function blump_private.claim_owner_invite(p_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = 'pg_catalog'
as $function$
declare
  v_email text;
  v_invite_id uuid;
  v_role text;
begin
  select lower(u.email)
    into v_email
    from auth.users as u
   where u.id = p_user_id
     and u.email_confirmed_at is not null
     and u.deleted_at is null;

  if v_email is null then
    return false;
  end if;

  select i.id, i.role
    into v_invite_id, v_role
    from blump_private.owner_invites as i
   where lower(i.email) = v_email
     and i.status = 'pending'
   order by i.created_at
   for update skip locked
   limit 1;

  if v_invite_id is null then
    return false;
  end if;

  update blump_private.owner_invites
     set status = 'claimed',
         claimed_user_id = p_user_id,
         claimed_at = pg_catalog.now()
   where id = v_invite_id
     and status = 'pending';

  if not found then
    return false;
  end if;

  insert into blump_private.owner_memberships
    (user_id, role, status, display_label, created_at, updated_at)
  values
    (p_user_id, v_role, 'active', 'OWNER', pg_catalog.now(), pg_catalog.now())
  on conflict (user_id) do update
    set role = excluded.role,
        status = 'active',
        updated_at = pg_catalog.now();

  return true;
end;
$function$;

revoke all on function blump_private.claim_owner_invite(uuid) from public, anon, authenticated;
grant execute on function blump_private.claim_owner_invite(uuid) to service_role;

commit;
