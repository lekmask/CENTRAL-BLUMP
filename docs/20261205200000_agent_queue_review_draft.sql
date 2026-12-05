-- REVIEW DRAFT — do not apply to production until tested on a disposable Supabase branch.
-- CENTRAL BLUMP only. Additive durable queue primitives; CASH ZONE is a separate project.
begin;
alter table blump_private.tasks
  add column if not exists agent_slug text,
  add column if not exists action text,
  add column if not exists idempotency_key text,
  add column if not exists attempt_count integer not null default 0,
  add column if not exists max_attempts integer not null default 4,
  add column if not exists available_at timestamptz not null default now(),
  add column if not exists lease_owner text,
  add column if not exists lease_expires_at timestamptz,
  add column if not exists requires_owner_approval boolean not null default true,
  add column if not exists owner_approval_id uuid,
  add column if not exists payload_sha256 text;
alter table blump_private.owner_approvals
  add column if not exists task_id uuid,
  add column if not exists payload_sha256 text,
  add column if not exists approver_user_id uuid references auth.users(id) on delete restrict;
do $$
begin
  if not exists (select 1 from pg_constraint where conname='tasks_attempt_count_check') then
    alter table blump_private.tasks add constraint tasks_attempt_count_check
      check (attempt_count >= 0 and max_attempts between 1 and 10 and attempt_count <= max_attempts);
  end if;
  if not exists (select 1 from pg_constraint where conname='tasks_owner_approval_fk') then
    alter table blump_private.tasks add constraint tasks_owner_approval_fk
      foreign key (owner_approval_id) references blump_private.owner_approvals(id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname='owner_approvals_task_fk') then
    alter table blump_private.owner_approvals add constraint owner_approvals_task_fk
      foreign key (task_id) references blump_private.tasks(id) on delete restrict;
  end if;
end $$;
create unique index if not exists tasks_idempotency_key_uidx on blump_private.tasks(idempotency_key) where idempotency_key is not null;
create unique index if not exists owner_approvals_task_uidx on blump_private.owner_approvals(task_id) where task_id is not null;
create index if not exists tasks_claim_idx on blump_private.tasks(status, available_at, priority desc, created_at) where status in ('queued','running');

create or replace function public.enqueue_blump_task(
  p_agent_slug text, p_action text, p_payload jsonb, p_idempotency_key text,
  p_requires_owner_approval boolean default true, p_priority smallint default 5
) returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid := auth.uid(); v_agent_id uuid; v_task_id uuid; v_approval_id uuid; v_digest text;
begin
  if v_user_id is null or coalesce(auth.jwt()->>'aal','') <> 'aal2'
     or not exists (select 1 from blump_private.owner_memberships m where m.user_id=v_user_id and m.role='owner' and m.status='active') then
    raise exception 'OWNER AAL2 requis';
  end if;
  if p_agent_slug is null or length(p_agent_slug)>80 or p_action is null or length(p_action)>100
     or p_idempotency_key is null or p_idempotency_key !~ '^[A-Za-z0-9:_-]{8,128} from blump_private.agents a where a.slug=p_agent_slug and a.status in ('planned','active');
  if v_agent_id is null then raise exception 'Agent inconnu ou indisponible'; end if;
  v_digest := encode(sha256(convert_to(p_action || E'\n' || p_payload::text,'UTF8')),'hex');
  insert into blump_private.tasks(agent_id,agent_slug,task_type,action,payload,status,priority,requested_by,idempotency_key,max_attempts,requires_owner_approval,payload_sha256)
  values(v_agent_id,p_agent_slug,p_action,p_action,p_payload,case when p_requires_owner_approval then 'waiting_approval' else 'queued' end,
    p_priority,v_user_id::text,p_idempotency_key,4,p_requires_owner_approval,v_digest)
  on conflict (idempotency_key) where idempotency_key is not null do nothing returning id into v_task_id;
  if v_task_id is null then
    select t.id into v_task_id from blump_private.tasks t where t.idempotency_key=p_idempotency_key;
    if not exists(select 1 from blump_private.tasks t where t.id=v_task_id and t.agent_slug=p_agent_slug and t.action=p_action and t.payload_sha256=v_digest) then
      raise exception 'Clé idempotente déjà utilisée pour une autre tâche';
    end if;
    return v_task_id;
  end if;
  if p_requires_owner_approval then
    insert into blump_private.owner_approvals(action,target,requested_by,reason,status,expires_at,task_id,payload_sha256)
    values(p_action,jsonb_build_object('task_id',v_task_id,'agent_slug',p_agent_slug,'payload',p_payload),
      v_user_id::text,'Approbation explicite requise','pending',now()+interval '24 hours',v_task_id,v_digest)
    returning id into v_approval_id;
    update blump_private.tasks set owner_approval_id=v_approval_id where id=v_task_id;
  end if;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('owner',v_user_id::text,'task.enqueued','task',v_task_id::text,
    jsonb_build_object('agent_slug',p_agent_slug,'action',p_action,'requires_owner_approval',p_requires_owner_approval,'payload_sha256',v_digest));
  return v_task_id;
end; $$;

create or replace function public.decide_blump_task(p_task_id uuid,p_decision text,p_reason text default null)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid := auth.uid(); v_task blump_private.tasks%rowtype; v_approval blump_private.owner_approvals%rowtype;
begin
  if v_user_id is null or coalesce(auth.jwt()->>'aal','') <> 'aal2'
     or not exists(select 1 from blump_private.owner_memberships m where m.user_id=v_user_id and m.role='owner' and m.status='active') then
    raise exception 'OWNER AAL2 requis';
  end if;
  if p_decision is null or p_decision not in ('approved','rejected') then raise exception 'Décision invalide'; end if;
  select * into v_task from blump_private.tasks where id=p_task_id for update;
  if not found or v_task.status<>'waiting_approval' or v_task.owner_approval_id is null then raise exception 'Tâche non disponible pour approbation'; end if;
  select * into v_approval from blump_private.owner_approvals where id=v_task.owner_approval_id and task_id=v_task.id for update;
  if not found or v_approval.status<>'pending' or v_approval.expires_at is null or v_approval.expires_at<=now()
     or v_approval.payload_sha256 is distinct from v_task.payload_sha256 then raise exception 'Approbation absente, expirée ou non concordante'; end if;
  update blump_private.owner_approvals set status=p_decision,approved_by=v_user_id::text,approver_user_id=v_user_id,decided_at=now(),reason=coalesce(p_reason,reason) where id=v_approval.id;
  update blump_private.tasks set status=case when p_decision='approved' then 'queued' else 'cancelled' end,available_at=now() where id=v_task.id;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('owner',v_user_id::text,'task.'||p_decision,'task',v_task.id::text,jsonb_build_object('approval_id',v_approval.id,'payload_sha256',v_task.payload_sha256));
  return true;
end; $$;

create or replace function public.claim_blump_task(p_worker_id text,p_lease_seconds integer default 60)
returns table(task_id uuid,agent_slug text,action text,idempotency_key text,payload jsonb,requires_owner_approval boolean,owner_approved_at timestamptz,lease_expires_at timestamptz,attempt_count integer)
language plpgsql security definer set search_path = ''
as $$
declare v_task blump_private.tasks%rowtype; v_now timestamptz := now();
begin
  if auth.role()<>'service_role' then raise exception 'service_role requis'; end if;
  if p_worker_id is null or length(trim(p_worker_id))<3 or length(p_worker_id)>120 or p_lease_seconds is null or p_lease_seconds not between 15 and 600 then
    raise exception 'Paramètres worker invalides';
  end if;
  with expired as (
    update blump_private.tasks t set status=case when t.attempt_count>=t.max_attempts then 'failed' else 'queued' end,
      completed_at=case when t.attempt_count>=t.max_attempts then v_now else null end,
      available_at=v_now,error='lease_expired',lease_owner=null,lease_expires_at=null
    where t.status='running' and t.lease_expires_at<=v_now returning t.id,t.status,t.attempt_count
  )
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  select 'worker',p_worker_id,case when status='failed' then 'task.dead_lettered' else 'task.lease_expired_requeued' end,
    'task',id::text,jsonb_build_object('attempt',attempt_count) from expired;
  select t.* into v_task from blump_private.tasks t
  left join blump_private.owner_approvals oa on oa.id=t.owner_approval_id
  where t.status='queued' and t.available_at<=v_now and t.attempt_count<t.max_attempts
    and (not t.requires_owner_approval or (oa.status='approved' and oa.decided_at is not null and oa.expires_at>v_now and oa.payload_sha256=t.payload_sha256))
  order by t.priority desc,t.created_at limit 1 for update of t skip locked;
  if not found then return; end if;
  update blump_private.tasks t set status='running',started_at=coalesce(t.started_at,v_now),attempt_count=t.attempt_count+1,
    lease_owner=p_worker_id,lease_expires_at=v_now+make_interval(secs=>p_lease_seconds)
  where t.id=v_task.id returning t.* into v_task;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('worker',p_worker_id,'task.claimed','task',v_task.id::text,jsonb_build_object('attempt',v_task.attempt_count,'lease_expires_at',v_task.lease_expires_at));
  return query select v_task.id,v_task.agent_slug,v_task.action,v_task.idempotency_key,v_task.payload,
    v_task.requires_owner_approval,
    (select oa.decided_at from blump_private.owner_approvals oa where oa.id=v_task.owner_approval_id),
    v_task.lease_expires_at,v_task.attempt_count;
end; $$;

create or replace function public.heartbeat_blump_task(p_task_id uuid,p_worker_id text,p_lease_seconds integer default 60)
returns timestamptz language plpgsql security definer set search_path = ''
as $$
declare v_expiry timestamptz;
begin
  if auth.role()<>'service_role' then raise exception 'service_role requis'; end if;
  if p_lease_seconds is null or p_lease_seconds not between 15 and 600 then raise exception 'Durée de lease invalide'; end if;
  update blump_private.tasks set lease_expires_at=now()+make_interval(secs=>p_lease_seconds)
   where id=p_task_id and status='running' and lease_owner=p_worker_id and lease_expires_at>now() returning lease_expires_at into v_expiry;
  if v_expiry is null then raise exception 'Lease absente ou expirée'; end if;
  return v_expiry;
end; $$;

create or replace function public.complete_blump_task(p_task_id uuid,p_worker_id text,p_result jsonb default '{}'::jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  if auth.role()<>'service_role' then raise exception 'service_role requis'; end if;
  if p_result is null or octet_length(p_result::text)>32768 then raise exception 'Résultat invalide'; end if;
  update blump_private.tasks set status='succeeded',result=p_result,completed_at=now(),lease_owner=null,lease_expires_at=null,error=null
   where id=p_task_id and status='running' and lease_owner=p_worker_id and lease_expires_at>now();
  get diagnostics v_count=row_count;
  if v_count<>1 then raise exception 'Lease invalide ou tâche déjà terminée'; end if;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('worker',p_worker_id,'task.succeeded','task',p_task_id::text,'{}'::jsonb);
  return true;
end; $$;

create or replace function public.fail_blump_task(p_task_id uuid,p_worker_id text,p_error text,p_retryable boolean default true)
returns text language plpgsql security definer set search_path = ''
as $$
declare v_task blump_private.tasks%rowtype; v_status text;
begin
  if auth.role()<>'service_role' then raise exception 'service_role requis'; end if;
  select * into v_task from blump_private.tasks where id=p_task_id for update;
  if not found or v_task.status<>'running' or v_task.lease_owner<>p_worker_id or v_task.lease_expires_at<=now() then raise exception 'Lease invalide ou expirée'; end if;
  v_status:=case when p_retryable and v_task.attempt_count<v_task.max_attempts then 'queued' else 'failed' end;
  update blump_private.tasks set status=v_status,error=left(coalesce(p_error,'execution_failed'),500),
    available_at=case when v_status='queued' then now()+make_interval(secs=>least(300,(2^v_task.attempt_count)::integer)) else available_at end,
    completed_at=case when v_status='failed' then now() else null end,lease_owner=null,lease_expires_at=null where id=p_task_id;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('worker',p_worker_id,case when v_status='queued' then 'task.retry_scheduled' else 'task.failed' end,
    'task',p_task_id::text,jsonb_build_object('retryable',p_retryable,'attempt',v_task.attempt_count,'error',left(coalesce(p_error,'execution_failed'),200)));
  return v_status;
end; $$;

revoke all on function public.enqueue_blump_task(text,text,jsonb,text,boolean,smallint) from public,anon;
revoke all on function public.decide_blump_task(uuid,text,text) from public,anon;
revoke all on function public.claim_blump_task(text,integer) from public,anon,authenticated;
revoke all on function public.heartbeat_blump_task(uuid,text,integer) from public,anon,authenticated;
revoke all on function public.complete_blump_task(uuid,text,jsonb) from public,anon,authenticated;
revoke all on function public.fail_blump_task(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.enqueue_blump_task(text,text,jsonb,text,boolean,smallint) to authenticated;
grant execute on function public.decide_blump_task(uuid,text,text) to authenticated;
grant execute on function public.claim_blump_task(text,integer) to service_role;
grant execute on function public.heartbeat_blump_task(uuid,text,integer) to service_role;
grant execute on function public.complete_blump_task(uuid,text,jsonb) to service_role;
grant execute on function public.fail_blump_task(uuid,text,text,boolean) to service_role;
commit;

     or p_payload is null or jsonb_typeof(p_payload)<>'object' or octet_length(p_payload::text)>32768
     or p_priority is null or p_priority not between 1 and 10 or p_requires_owner_approval is null then
    raise exception 'Paramètres de tâche invalides';
  end if;
  -- The caller cannot self-classify an arbitrary action as approval-exempt.
  -- Exemptions are restricted here to the same explicit read-only allowlist
  -- used by the API policy; every other action must enter waiting_approval.
  if not p_requires_owner_approval and p_action not in (
    'list_files', 'list_agents', 'list_storage_accounts', 'list_memories',
    'read_metadata', 'search_files', 'list_audit_events'
  ) then
    raise exception 'Approbation OWNER obligatoire pour cette action';
  end if;
  select a.id into v_agent_id from blump_private.agents a where a.slug=p_agent_slug and a.status in ('planned','active');
  if v_agent_id is null then raise exception 'Agent inconnu ou indisponible'; end if;
  v_digest := encode(sha256(convert_to(p_action || E'\n' || p_payload::text,'UTF8')),'hex');
  insert into blump_private.tasks(agent_id,agent_slug,task_type,action,payload,status,priority,requested_by,idempotency_key,max_attempts,requires_owner_approval,payload_sha256)
  values(v_agent_id,p_agent_slug,p_action,p_action,p_payload,case when p_requires_owner_approval then 'waiting_approval' else 'queued' end,
    p_priority,v_user_id::text,p_idempotency_key,4,p_requires_owner_approval,v_digest)
  on conflict (idempotency_key) where idempotency_key is not null do nothing returning id into v_task_id;
  if v_task_id is null then
    select t.id into v_task_id from blump_private.tasks t where t.idempotency_key=p_idempotency_key;
    if not exists(select 1 from blump_private.tasks t where t.id=v_task_id and t.agent_slug=p_agent_slug and t.action=p_action and t.payload_sha256=v_digest) then
      raise exception 'Clé idempotente déjà utilisée pour une autre tâche';
    end if;
    return v_task_id;
  end if;
  if p_requires_owner_approval then
    insert into blump_private.owner_approvals(action,target,requested_by,reason,status,expires_at,task_id,payload_sha256)
    values(p_action,jsonb_build_object('task_id',v_task_id,'agent_slug',p_agent_slug,'payload',p_payload),
      v_user_id::text,'Approbation explicite requise','pending',now()+interval '24 hours',v_task_id,v_digest)
    returning id into v_approval_id;
    update blump_private.tasks set owner_approval_id=v_approval_id where id=v_task_id;
  end if;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('owner',v_user_id::text,'task.enqueued','task',v_task_id::text,
    jsonb_build_object('agent_slug',p_agent_slug,'action',p_action,'requires_owner_approval',p_requires_owner_approval,'payload_sha256',v_digest));
  return v_task_id;
end; $$;

create or replace function public.decide_blump_task(p_task_id uuid,p_decision text,p_reason text default null)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid := auth.uid(); v_task blump_private.tasks%rowtype; v_approval blump_private.owner_approvals%rowtype;
begin
  if v_user_id is null or coalesce(auth.jwt()->>'aal','') <> 'aal2'
     or not exists(select 1 from blump_private.owner_memberships m where m.user_id=v_user_id and m.role='owner' and m.status='active') then
    raise exception 'OWNER AAL2 requis';
  end if;
  if p_decision is null or p_decision not in ('approved','rejected') then raise exception 'Décision invalide'; end if;
  select * into v_task from blump_private.tasks where id=p_task_id for update;
  if not found or v_task.status<>'waiting_approval' or v_task.owner_approval_id is null then raise exception 'Tâche non disponible pour approbation'; end if;
  select * into v_approval from blump_private.owner_approvals where id=v_task.owner_approval_id and task_id=v_task.id for update;
  if not found or v_approval.status<>'pending' or v_approval.expires_at is null or v_approval.expires_at<=now()
     or v_approval.payload_sha256 is distinct from v_task.payload_sha256 then raise exception 'Approbation absente, expirée ou non concordante'; end if;
  update blump_private.owner_approvals set status=p_decision,approved_by=v_user_id::text,approver_user_id=v_user_id,decided_at=now(),reason=coalesce(p_reason,reason) where id=v_approval.id;
  update blump_private.tasks set status=case when p_decision='approved' then 'queued' else 'cancelled' end,available_at=now() where id=v_task.id;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('owner',v_user_id::text,'task.'||p_decision,'task',v_task.id::text,jsonb_build_object('approval_id',v_approval.id,'payload_sha256',v_task.payload_sha256));
  return true;
end; $$;

create or replace function public.claim_blump_task(p_worker_id text,p_lease_seconds integer default 60)
returns table(task_id uuid,agent_slug text,action text,idempotency_key text,payload jsonb,requires_owner_approval boolean,owner_approved_at timestamptz,lease_expires_at timestamptz,attempt_count integer)
language plpgsql security definer set search_path = ''
as $$
declare v_task blump_private.tasks%rowtype; v_now timestamptz := now();
begin
  if auth.role()<>'service_role' then raise exception 'service_role requis'; end if;
  if p_worker_id is null or length(trim(p_worker_id))<3 or length(p_worker_id)>120 or p_lease_seconds is null or p_lease_seconds not between 15 and 600 then
    raise exception 'Paramètres worker invalides';
  end if;
  with expired as (
    update blump_private.tasks t set status=case when t.attempt_count>=t.max_attempts then 'failed' else 'queued' end,
      completed_at=case when t.attempt_count>=t.max_attempts then v_now else null end,
      available_at=v_now,error='lease_expired',lease_owner=null,lease_expires_at=null
    where t.status='running' and t.lease_expires_at<=v_now returning t.id,t.status,t.attempt_count
  )
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  select 'worker',p_worker_id,case when status='failed' then 'task.dead_lettered' else 'task.lease_expired_requeued' end,
    'task',id::text,jsonb_build_object('attempt',attempt_count) from expired;
  select t.* into v_task from blump_private.tasks t
  left join blump_private.owner_approvals oa on oa.id=t.owner_approval_id
  where t.status='queued' and t.available_at<=v_now and t.attempt_count<t.max_attempts
    and (not t.requires_owner_approval or (oa.status='approved' and oa.decided_at is not null and oa.expires_at>v_now and oa.payload_sha256=t.payload_sha256))
  order by t.priority desc,t.created_at limit 1 for update of t skip locked;
  if not found then return; end if;
  update blump_private.tasks t set status='running',started_at=coalesce(t.started_at,v_now),attempt_count=t.attempt_count+1,
    lease_owner=p_worker_id,lease_expires_at=v_now+make_interval(secs=>p_lease_seconds)
  where t.id=v_task.id returning t.* into v_task;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('worker',p_worker_id,'task.claimed','task',v_task.id::text,jsonb_build_object('attempt',v_task.attempt_count,'lease_expires_at',v_task.lease_expires_at));
  return query select v_task.id,v_task.agent_slug,v_task.action,v_task.idempotency_key,v_task.payload,
    v_task.requires_owner_approval,
    (select oa.decided_at from blump_private.owner_approvals oa where oa.id=v_task.owner_approval_id),
    v_task.lease_expires_at,v_task.attempt_count;
end; $$;

create or replace function public.heartbeat_blump_task(p_task_id uuid,p_worker_id text,p_lease_seconds integer default 60)
returns timestamptz language plpgsql security definer set search_path = ''
as $$
declare v_expiry timestamptz;
begin
  if auth.role()<>'service_role' then raise exception 'service_role requis'; end if;
  if p_lease_seconds is null or p_lease_seconds not between 15 and 600 then raise exception 'Durée de lease invalide'; end if;
  update blump_private.tasks set lease_expires_at=now()+make_interval(secs=>p_lease_seconds)
   where id=p_task_id and status='running' and lease_owner=p_worker_id and lease_expires_at>now() returning lease_expires_at into v_expiry;
  if v_expiry is null then raise exception 'Lease absente ou expirée'; end if;
  return v_expiry;
end; $$;

create or replace function public.complete_blump_task(p_task_id uuid,p_worker_id text,p_result jsonb default '{}'::jsonb)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  if auth.role()<>'service_role' then raise exception 'service_role requis'; end if;
  if p_result is null or octet_length(p_result::text)>32768 then raise exception 'Résultat invalide'; end if;
  update blump_private.tasks set status='succeeded',result=p_result,completed_at=now(),lease_owner=null,lease_expires_at=null,error=null
   where id=p_task_id and status='running' and lease_owner=p_worker_id and lease_expires_at>now();
  get diagnostics v_count=row_count;
  if v_count<>1 then raise exception 'Lease invalide ou tâche déjà terminée'; end if;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('worker',p_worker_id,'task.succeeded','task',p_task_id::text,'{}'::jsonb);
  return true;
end; $$;

create or replace function public.fail_blump_task(p_task_id uuid,p_worker_id text,p_error text,p_retryable boolean default true)
returns text language plpgsql security definer set search_path = ''
as $$
declare v_task blump_private.tasks%rowtype; v_status text;
begin
  if auth.role()<>'service_role' then raise exception 'service_role requis'; end if;
  select * into v_task from blump_private.tasks where id=p_task_id for update;
  if not found or v_task.status<>'running' or v_task.lease_owner<>p_worker_id or v_task.lease_expires_at<=now() then raise exception 'Lease invalide ou expirée'; end if;
  v_status:=case when p_retryable and v_task.attempt_count<v_task.max_attempts then 'queued' else 'failed' end;
  update blump_private.tasks set status=v_status,error=left(coalesce(p_error,'execution_failed'),500),
    available_at=case when v_status='queued' then now()+make_interval(secs=>least(300,(2^v_task.attempt_count)::integer)) else available_at end,
    completed_at=case when v_status='failed' then now() else null end,lease_owner=null,lease_expires_at=null where id=p_task_id;
  insert into blump_private.audit_events(actor_type,actor_id,event_type,target_type,target_id,details)
  values('worker',p_worker_id,case when v_status='queued' then 'task.retry_scheduled' else 'task.failed' end,
    'task',p_task_id::text,jsonb_build_object('retryable',p_retryable,'attempt',v_task.attempt_count,'error',left(coalesce(p_error,'execution_failed'),200)));
  return v_status;
end; $$;

revoke all on function public.enqueue_blump_task(text,text,jsonb,text,boolean,smallint) from public,anon;
revoke all on function public.decide_blump_task(uuid,text,text) from public,anon;
revoke all on function public.claim_blump_task(text,integer) from public,anon,authenticated;
revoke all on function public.heartbeat_blump_task(uuid,text,integer) from public,anon,authenticated;
revoke all on function public.complete_blump_task(uuid,text,jsonb) from public,anon,authenticated;
revoke all on function public.fail_blump_task(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.enqueue_blump_task(text,text,jsonb,text,boolean,smallint) to authenticated;
grant execute on function public.decide_blump_task(uuid,text,text) to authenticated;
grant execute on function public.claim_blump_task(text,integer) to service_role;
grant execute on function public.heartbeat_blump_task(uuid,text,integer) to service_role;
grant execute on function public.complete_blump_task(uuid,text,jsonb) to service_role;
grant execute on function public.fail_blump_task(uuid,text,text,boolean) to service_role;
commit;
