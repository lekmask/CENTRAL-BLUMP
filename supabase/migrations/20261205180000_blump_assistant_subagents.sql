-- Allow each CENTRAL BLUMP agent's own assistant to have a separate conversation.
create or replace function public.get_blump_agent_prompt(p_agent_slug text)
returns table (display_name text, system_instructions text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_blump_owner() then raise exception 'Accès OWNER requis'; end if;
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
$$;

create or replace function public.get_or_create_blump_assistant_conversation(p_agent_slug text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_user_id is null or not public.is_blump_owner() then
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
$$;

revoke all on function public.get_blump_agent_prompt(text) from public, anon;
revoke all on function public.get_or_create_blump_assistant_conversation(text) from public, anon;
grant execute on function public.get_blump_agent_prompt(text) to authenticated;
grant execute on function public.get_or_create_blump_assistant_conversation(text) to authenticated;
