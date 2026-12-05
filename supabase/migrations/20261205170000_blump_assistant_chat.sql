-- CENTRAL BLUMP: persistent private assistant conversations.
-- Access is granted only to active owner_memberships; no user is auto-promoted.
-- Apply only to the dedicated CENTRAL BLUMP project.

create or replace function public.is_blump_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from blump_private.owner_memberships m
    where m.user_id = auth.uid()
      and m.status = 'active'
      and m.role = 'owner'
  );
$$;

revoke all on function public.is_blump_owner() from public, anon;
grant execute on function public.is_blump_owner() to authenticated;

create table if not exists public.blump_assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_slug text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, agent_slug)
);

create table if not exists public.blump_assistant_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.blump_assistant_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  role text not null check (role in ('user','assistant')),
  content text not null check (length(btrim(content)) between 1 and 12000),
  created_at timestamptz not null default now(),
  unique (conversation_id, request_id, role)
);

create index if not exists blump_assistant_messages_conversation_created_idx
  on public.blump_assistant_messages (conversation_id, created_at, id);

alter table public.blump_assistant_conversations enable row level security;
alter table public.blump_assistant_messages enable row level security;
revoke all on table public.blump_assistant_conversations from public, anon, authenticated;
revoke all on table public.blump_assistant_messages from public, anon, authenticated;
grant select on table public.blump_assistant_conversations to authenticated;
grant select on table public.blump_assistant_messages to authenticated;

drop policy if exists blump_assistant_conversations_owner_read on public.blump_assistant_conversations;
create policy blump_assistant_conversations_owner_read
on public.blump_assistant_conversations for select to authenticated
using (user_id = (select auth.uid()) and public.is_blump_owner());

drop policy if exists blump_assistant_messages_owner_read on public.blump_assistant_messages;
create policy blump_assistant_messages_owner_read
on public.blump_assistant_messages for select to authenticated
using (
  user_id = (select auth.uid())
  and public.is_blump_owner()
  and exists (
    select 1 from public.blump_assistant_conversations c
    where c.id = blump_assistant_messages.conversation_id
      and c.user_id = (select auth.uid())
  )
);

create or replace function public.request_blump_owner_access()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentification requise'; end if;
  insert into blump_private.owner_memberships (user_id, role, status, display_label)
  values (v_user_id, 'owner', 'invited', 'Demande OWNER')
  on conflict (user_id) do nothing;
  return 'pending';
end;
$$;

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
  if not exists (select 1 from blump_private.agents a where a.slug = p_agent_slug and a.status in ('planned','active')) then
    raise exception 'Agent introuvable';
  end if;
  insert into public.blump_assistant_conversations (user_id, agent_slug)
  values (v_user_id, p_agent_slug)
  on conflict (user_id, agent_slug)
  do update set updated_at = now()
  returning id into v_conversation_id;
  return v_conversation_id;
end;
$$;

create or replace function public.append_blump_assistant_messages(
  p_conversation_id uuid,
  p_request_id uuid,
  p_user_content text,
  p_assistant_content text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null or not public.is_blump_owner() then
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
$$;

revoke all on function public.request_blump_owner_access() from public, anon;
revoke all on function public.get_blump_agent_prompt(text) from public, anon;
revoke all on function public.get_or_create_blump_assistant_conversation(text) from public, anon;
revoke all on function public.append_blump_assistant_messages(uuid, uuid, text, text) from public, anon;
grant execute on function public.request_blump_owner_access() to authenticated;
grant execute on function public.get_blump_agent_prompt(text) to authenticated;
grant execute on function public.get_or_create_blump_assistant_conversation(text) to authenticated;
grant execute on function public.append_blump_assistant_messages(uuid, uuid, text, text) to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename = 'blump_assistant_messages'
  ) then
    alter publication supabase_realtime add table public.blump_assistant_messages;
  end if;
end;
$$;
