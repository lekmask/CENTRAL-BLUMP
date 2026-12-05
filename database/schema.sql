-- PROPOSITION DE SCHEMA UNIQUEMENT.
-- À auditer puis appliquer uniquement dans un nouveau projet Supabase CENTRAL BLUMP.
-- Ne jamais exécuter dans le projet CASH ZONE.
create schema if not exists blump_private;

create table if not exists blump_private.storage_accounts (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  label text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists blump_private.file_objects (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references blump_private.file_objects(id) on delete restrict,
  storage_account_id uuid references blump_private.storage_accounts(id) on delete restrict,
  name text not null,
  object_key text,
  mime_type text,
  size_bytes bigint,
  sha256 text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists blump_private.owner_approvals (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  target jsonb not null default '{}'::jsonb,
  requested_by uuid,
  approved_by uuid,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);

create table if not exists blump_private.audit_events (
  id bigint generated always as identity primary key,
  actor_id uuid,
  event_type text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table blump_private.storage_accounts enable row level security;
alter table blump_private.file_objects enable row level security;
alter table blump_private.owner_approvals enable row level security;
alter table blump_private.audit_events enable row level security;

-- Accès client fermé par défaut : accès via API serveur après authentification/autorisation.
revoke all on schema blump_private from public, anon, authenticated;
revoke all on all tables in schema blump_private from public, anon, authenticated;
