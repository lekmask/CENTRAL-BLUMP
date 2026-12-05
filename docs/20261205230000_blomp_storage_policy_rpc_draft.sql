-- REVIEW DRAFT ONLY. Do not apply to production until the owner-settings
-- and audit RPC contract has been reviewed and tested on a disposable database.
-- Keep the generic owner_settings and append-only audit_events tables private:
-- service_role receives narrow RPC access, not direct table or sequence grants.
begin;

create or replace function blump_private.get_storage_policy()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_value jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role requis';
  end if;

  select s.value into v_value
  from blump_private.owner_settings s
  where s.key = 'storage_policy';

  if v_value is null or jsonb_typeof(v_value) <> 'object' then
    return jsonb_build_object(
      'writes_enabled', false,
      'ai_memory_writes_enabled', false
    );
  end if;

  return jsonb_build_object(
    'writes_enabled', coalesce((v_value ->> 'writes_enabled')::boolean, false),
    'ai_memory_writes_enabled', coalesce((v_value ->> 'ai_memory_writes_enabled')::boolean, false)
  );
end;
$function$;

create or replace function blump_private.set_storage_policy(
  p_writes_enabled boolean,
  p_ai_memory_writes_enabled boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role requis';
  end if;
  if p_writes_enabled is null or p_ai_memory_writes_enabled is null
     or (p_ai_memory_writes_enabled and not p_writes_enabled) then
    raise exception 'Politique de stockage invalide';
  end if;

  insert into blump_private.owner_settings(key, value, updated_at)
  values (
    'storage_policy',
    jsonb_build_object(
      'writes_enabled', p_writes_enabled,
      'ai_memory_writes_enabled', p_ai_memory_writes_enabled
    ),
    now()
  )
  on conflict (key) do update
    set value = excluded.value,
        updated_at = excluded.updated_at;
end;
$function$;

create or replace function blump_private.append_storage_audit_event(
  p_actor_id uuid,
  p_event_type text,
  p_target_id uuid,
  p_details jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_allowed_events constant text[] := array[
    'STORAGE_ACCOUNT_ADD_FAILED',
    'STORAGE_ACCOUNT_ADDED',
    'STORAGE_ACCOUNT_DISABLED',
    'STORAGE_ACCOUNT_TESTED',
    'STORAGE_ROUNDTRIP_VERIFIED',
    'STORAGE_ACCOUNT_TEST_FAILED',
    'STORAGE_ROUTE_SET',
    'STORAGE_WRITE_POLICY_CHANGE_REQUESTED',
    'STORAGE_WRITE_POLICY_SET'
  ];
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'service_role requis';
  end if;
  if p_actor_id is null
     or p_event_type is null
     or not (p_event_type = any(v_allowed_events))
     or (p_target_id is null and p_event_type not in (
       'STORAGE_WRITE_POLICY_CHANGE_REQUESTED',
       'STORAGE_WRITE_POLICY_SET'
     ))
     or p_details is null
     or jsonb_typeof(p_details) <> 'object'
     or octet_length(p_details::text) > 8192 then
    raise exception 'Événement d’audit stockage invalide';
  end if;

  insert into blump_private.audit_events(
    actor_type, actor_id, event_type, target_type, target_id, details
  )
  values(
    'owner', p_actor_id::text, p_event_type,
    'storage_account', p_target_id::text, p_details
  );
end;
$function$;

revoke all on function blump_private.get_storage_policy() from public, anon, authenticated;
revoke all on function blump_private.set_storage_policy(boolean, boolean) from public, anon, authenticated;
revoke all on function blump_private.append_storage_audit_event(uuid, text, uuid, jsonb) from public, anon, authenticated;

grant execute on function blump_private.get_storage_policy() to service_role;
grant execute on function blump_private.set_storage_policy(boolean, boolean) to service_role;
grant execute on function blump_private.append_storage_audit_event(uuid, text, uuid, jsonb) to service_role;

commit;
