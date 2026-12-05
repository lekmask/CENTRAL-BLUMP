-- CENTRAL BLUMP core schema v1
-- Apply only to the dedicated CENTRAL BLUMP Supabase project.
-- Never apply to CASH ZONE.
create schema if not exists blump_private;

create table if not exists blump_private.owner_settings (
  key text primary key, value jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now()
);
create table if not exists blump_private.storage_accounts (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('blomp','s3_compatible','other')),
  label text not null,
  status text not null default 'pending' check (status in ('pending','active','degraded','disabled','error')),
  endpoint text, region text, capacity_bytes bigint check (capacity_bytes is null or capacity_bytes >= 0),
  metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists blump_private.file_objects (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references blump_private.file_objects(id) on delete restrict,
  storage_account_id uuid references blump_private.storage_accounts(id) on delete restrict,
  name text not null, object_key text, mime_type text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0), sha256 text,
  status text not null default 'indexed' check (status in ('pending','uploading','verified','indexed','missing','error','trashed')),
  version integer not null default 1 check (version > 0), metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(storage_account_id, object_key)
);
create table if not exists blump_private.agents (
  id uuid primary key default gen_random_uuid(), slug text not null unique, display_name text not null, role text not null,
  status text not null default 'planned' check (status in ('planned','active','paused','error')),
  system_instructions text, permissions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists blump_private.agent_assistants (
  id uuid primary key default gen_random_uuid(), agent_id uuid not null references blump_private.agents(id) on delete restrict,
  slug text not null unique, display_name text not null, instructions text,
  status text not null default 'planned' check (status in ('planned','active','paused','error')), created_at timestamptz not null default now()
);
create table if not exists blump_private.ai_memories (
  id uuid primary key default gen_random_uuid(),
  owner_type text not null check (owner_type in ('central','agent','assistant')), owner_id uuid,
  memory_type text not null default 'note', content jsonb not null, source text,
  sensitivity text not null default 'normal' check (sensitivity in ('normal','confidential','restricted')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists blump_private.tasks (
  id uuid primary key default gen_random_uuid(), agent_id uuid references blump_private.agents(id) on delete restrict,
  task_type text not null, payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','running','waiting_approval','succeeded','failed','cancelled')),
  priority smallint not null default 5 check (priority between 1 and 10), requested_by text not null default 'system',
  result jsonb, error text, created_at timestamptz not null default now(), started_at timestamptz, completed_at timestamptz
);
create table if not exists blump_private.owner_approvals (
  id uuid primary key default gen_random_uuid(), action text not null, target jsonb not null default '{}'::jsonb,
  requested_by text not null, reason text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','expired','cancelled')),
  approved_by text, created_at timestamptz not null default now(), decided_at timestamptz, expires_at timestamptz
);
create table if not exists blump_private.audit_events (
  id bigint generated always as identity primary key, actor_type text not null, actor_id text, event_type text not null,
  target_type text, target_id text, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create table if not exists blump_private.integration_messages (
  id uuid primary key default gen_random_uuid(), source_system text not null, destination_system text not null,
  message_type text not null, idempotency_key text not null unique, payload jsonb not null,
  status text not null default 'received' check (status in ('received','validated','processing','completed','rejected','failed')),
  created_at timestamptz not null default now(), processed_at timestamptz
);
create table if not exists blump_private.backup_jobs (
  id uuid primary key default gen_random_uuid(), storage_account_id uuid references blump_private.storage_accounts(id) on delete restrict,
  backup_type text not null check (backup_type in ('manual','daily','weekly','monthly')),
  status text not null default 'queued' check (status in ('queued','running','verified','failed')),
  manifest jsonb not null default '{}'::jsonb, started_at timestamptz, completed_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists blump_private.transfer_jobs (
  id uuid primary key default gen_random_uuid(), file_id uuid references blump_private.file_objects(id) on delete restrict,
  source_account_id uuid references blump_private.storage_accounts(id) on delete restrict,
  destination_account_id uuid references blump_private.storage_accounts(id) on delete restrict,
  direction text not null check (direction in ('upload','download','copy','restore')),
  status text not null default 'queued' check (status in ('queued','running','verifying','completed','failed','cancelled')),
  bytes_transferred bigint not null default 0 check (bytes_transferred >= 0), checksum_verified boolean not null default false,
  error text, created_at timestamptz not null default now(), completed_at timestamptz
);

create index if not exists file_objects_parent_idx on blump_private.file_objects(parent_id);
create index if not exists file_objects_account_idx on blump_private.file_objects(storage_account_id);
create index if not exists file_objects_status_idx on blump_private.file_objects(status);
create index if not exists ai_memories_owner_idx on blump_private.ai_memories(owner_type, owner_id);
create index if not exists tasks_status_priority_idx on blump_private.tasks(status, priority, created_at);
create index if not exists owner_approvals_pending_idx on blump_private.owner_approvals(status, created_at);
create index if not exists audit_events_created_idx on blump_private.audit_events(created_at desc);
create index if not exists audit_events_type_idx on blump_private.audit_events(event_type);
create index if not exists integration_messages_status_idx on blump_private.integration_messages(status, created_at);
create index if not exists agent_assistants_agent_id_idx on blump_private.agent_assistants(agent_id);
create index if not exists backup_jobs_storage_account_id_idx on blump_private.backup_jobs(storage_account_id);
create index if not exists tasks_agent_id_idx on blump_private.tasks(agent_id);
create index if not exists transfer_jobs_file_id_idx on blump_private.transfer_jobs(file_id);
create index if not exists transfer_jobs_source_account_id_idx on blump_private.transfer_jobs(source_account_id);
create index if not exists transfer_jobs_destination_account_id_idx on blump_private.transfer_jobs(destination_account_id);

alter table blump_private.owner_settings enable row level security;
alter table blump_private.storage_accounts enable row level security;
alter table blump_private.file_objects enable row level security;
alter table blump_private.agents enable row level security;
alter table blump_private.agent_assistants enable row level security;
alter table blump_private.ai_memories enable row level security;
alter table blump_private.tasks enable row level security;
alter table blump_private.owner_approvals enable row level security;
alter table blump_private.audit_events enable row level security;
alter table blump_private.integration_messages enable row level security;
alter table blump_private.backup_jobs enable row level security;
alter table blump_private.transfer_jobs enable row level security;

revoke all on schema blump_private from public, anon, authenticated;
revoke all on all tables in schema blump_private from public, anon, authenticated;
revoke all on all sequences in schema blump_private from public, anon, authenticated;

insert into blump_private.agents (slug, display_name, role, system_instructions)
values
 ('central-director','IA centrale','Orchestration et supervision','Coordonner les agents, arbitrer les tâches et respecter les validations OWNER.'),
 ('blump-ia-liaison','BLUMP IA LIAISON','Communication inter-systèmes','Échanger avec CASH ZONE uniquement via le canal Supabase dédié et autorisé.'),
 ('storage-manager','IA Stockage','Gestion multi-comptes','Gérer l’index et les transferts via des adaptateurs vérifiés.'),
 ('file-manager','IA Fichiers','Gestion documentaire','Organiser les métadonnées sans suppression non approuvée.'),
 ('memory-manager','IA Mémoire','Mémoire artificielle','Gérer les mémoires selon les permissions et niveaux de sensibilité.'),
 ('backup-manager','IA Sauvegardes','Sauvegarde et restauration','Planifier et vérifier les sauvegardes.'),
 ('security-auditor','IA Sécurité','Sécurité et audit','Contrôler les permissions, événements et anomalies.')
on conflict (slug) do nothing;

insert into blump_private.agent_assistants (agent_id, slug, display_name, instructions)
select id, slug || '-assistant', 'Assistant ' || display_name,
       'Assister l’agent sans dépasser ses permissions. Signaler toute action sensible pour validation OWNER.'
from blump_private.agents on conflict (slug) do nothing;
