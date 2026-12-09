-- REVIEW DRAFT ONLY. Do not apply to production before disposable-database replay and OWNER review.
-- CENTRAL BLUMP: require AAL2 for direct assistant RPC calls as well as the Edge Function.
begin;

CREATE OR REPLACE FUNCTION public.append_blump_assistant_messages(p_conversation_id uuid, p_request_id uuid, p_user_content text, p_assistant_content text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not public.is_blump_owner() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'Accès OWNER actif requis';
  end if;
  if p_request_id is null
    or length(btrim(coalesce(p_user_content, ''))) not between 1 and 1600
    or length(btrim(coalesce(p_assistant_content, ''))) not between 1 and 12000 then
    raise exception 'Messages invalides';
  end if;
  if not exists (
    select 1 from public.blump_assistant_conversations c
    where c.id = p_conversation_id and c.user_id = v_user_id
  ) then raise exception 'Conversation introuvable'; end if;

  insert into public.blump_assistant_messages (conversation_id, user_id, request_id, role, content)
  values
    (p_conversation_id, v_user_id, p_request_id, 'user', btrim(p_user_content)),
    (p_conversation_id, v_user_id, p_request_id, 'assistant', btrim(p_assistant_content))
  on conflict (conversation_id, request_id, role) do nothing;

  update public.blump_assistant_conversations
  set updated_at = now()
  where id = p_conversation_id and user_id = v_user_id;
  return true;
end;
$function$;

REVOKE ALL ON FUNCTION public.append_blump_assistant_messages(p_conversation_id uuid, p_request_id uuid, p_user_content text, p_assistant_content text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.append_blump_assistant_messages(p_conversation_id uuid, p_request_id uuid, p_user_content text, p_assistant_content text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_blump_agent_prompt(p_agent_slug text)
 RETURNS TABLE(display_name text, system_instructions text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not public.is_blump_owner() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then raise exception 'Accès OWNER requis'; end if;
  return query
    select a.display_name, coalesce(a.system_instructions, '')
    from blump_private.agents a
    where a.slug = p_agent_slug and a.status in ('planned','active')
    union all
    select aa.display_name, coalesce(aa.instructions, '')
    from blump_private.agent_assistants aa
    where aa.slug = p_agent_slug and aa.status in ('planned','active')
    limit 1;
end;
$function$;

REVOKE ALL ON FUNCTION public.get_blump_agent_prompt(p_agent_slug text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_blump_agent_prompt(p_agent_slug text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_or_create_blump_assistant_conversation(p_agent_slug text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_user_id is null or not public.is_blump_owner() or coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'Accès OWNER actif requis';
  end if;
  if not (
    exists (select 1 from blump_private.agents a where a.slug = p_agent_slug and a.status in ('planned','active'))
    or exists (select 1 from blump_private.agent_assistants aa where aa.slug = p_agent_slug and aa.status in ('planned','active'))
  ) then
    raise exception 'Agent ou assistant introuvable';
  end if;
  insert into public.blump_assistant_conversations (user_id, agent_slug)
  values (v_user_id, p_agent_slug)
  on conflict (user_id, agent_slug)
  do update set updated_at = now()
  returning id into v_conversation_id;
  return v_conversation_id;
end;
$function$;

REVOKE ALL ON FUNCTION public.get_or_create_blump_assistant_conversation(p_agent_slug text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_or_create_blump_assistant_conversation(p_agent_slug text) TO authenticated;

commit;
