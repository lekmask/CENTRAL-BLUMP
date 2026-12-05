-- CENTRAL BLUMP: secure multi-account Blomp storage metadata and Vault access.
-- Secrets are stored only in Supabase Vault; never in table metadata or browser storage.
-- Existing file metadata and all existing agent data remain untouched.

alter table blump_private.storage_accounts
  add column if not exists bucket text check (bucket is null or (length(bucket) between 3 and 63 and bucket ~ '^[a-z0-9][a-z0-9.-]*[a-z0-9]
  add column if not exists last_verified_at timestamptz,
  add column if not exists roundtrip_verified_at timestamptz;

create unique index if not exists storage_accounts_provider_label_uidx
  on blump_private.storage_accounts(provider, lower(label));

create table if not exists blump_private.storage_routes (
  namespace text primary key check (namespace in (
    'IA_MEMORY','BACKUP','DEVELOPMENT','AGENTS_IA','OWNER','DATA_ARCHIVES'
  )),
  storage_account_id uuid not null references blump_private.storage_accounts(id) on delete restrict,
  is_primary boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table blump_private.storage_routes enable row level security;
revoke all on blump_private.storage_routes from public, anon, authenticated;
grant select, insert, update, delete on blump_private.storage_routes to service_role;
grant select, insert, update, delete on blump_private.storage_accounts to service_role;

create or replace function blump_private.store_storage_secret(
  p_secret text,
  p_name text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_secret is null or length(p_secret) < 16 or length(p_secret) > 10000 then
    raise exception 'Secret payload invalide';
  end if;
  if p_name is null or length(trim(p_name)) not between 3 and 180 then
    raise exception 'Nom de secret invalide';
  end if;
  select vault.create_secret(p_secret, trim(p_name), left(coalesce(p_description,''),500), null)
    into v_id;
  if v_id is null then raise exception 'Vault n’a pas créé le secret'; end if;
  return v_id;
end;
$$;

create or replace function blump_private.read_storage_secret(p_secret_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  if p_secret_id is null or not exists (
    select 1 from blump_private.storage_accounts
    where vault_secret_id = p_secret_id
  ) then
    raise exception 'Secret de stockage introuvable';
  end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where id = p_secret_id;
  if v_secret is null then raise exception 'Secret indisponible'; end if;
  return v_secret;
end;
$$;

revoke all on function blump_private.store_storage_secret(text,text,text) from public, anon, authenticated;
revoke all on function blump_private.read_storage_secret(uuid) from public, anon, authenticated;
grant execute on function blump_private.store_storage_secret(text,text,text) to service_role;
grant execute on function blump_private.read_storage_secret(uuid) to service_role;

comment on table blump_private.storage_routes is
  'Owner-controlled mapping from CENTRAL BLUMP logical namespaces to verified storage accounts.';
comment on column blump_private.storage_accounts.vault_secret_id is
  'Reference to encrypted S3 credentials in Supabase Vault; never store credentials in metadata.';
 and bucket !~ '\\.\\.')),
  add column if not exists vault_secret_id uuid,
  add column if not exists last_verified_at timestamptz,
  add column if not exists roundtrip_verified_at timestamptz;

create unique index if not exists storage_accounts_provider_label_uidx
  on blump_private.storage_accounts(provider, lower(label));

create table if not exists blump_private.storage_routes (
  namespace text primary key check (namespace in (
    'IA_MEMORY','BACKUP','DEVELOPMENT','AGENTS_IA','OWNER','DATA_ARCHIVES'
  )),
  storage_account_id uuid not null references blump_private.storage_accounts(id) on delete restrict,
  is_primary boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table blump_private.storage_routes enable row level security;
revoke all on blump_private.storage_routes from public, anon, authenticated;
grant select, insert, update, delete on blump_private.storage_routes to service_role;
grant select, insert, update, delete on blump_private.storage_accounts to service_role;

create or replace function blump_private.store_storage_secret(
  p_secret text,
  p_name text,
  p_description text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_secret is null or length(p_secret) < 16 or length(p_secret) > 10000 then
    raise exception 'Secret payload invalide';
  end if;
  if p_name is null or length(trim(p_name)) not between 3 and 180 then
    raise exception 'Nom de secret invalide';
  end if;
  select vault.create_secret(p_secret, trim(p_name), left(coalesce(p_description,''),500), null)
    into v_id;
  if v_id is null then raise exception 'Vault n’a pas créé le secret'; end if;
  return v_id;
end;
$$;

create or replace function blump_private.read_storage_secret(p_secret_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  if p_secret_id is null or not exists (
    select 1 from blump_private.storage_accounts
    where vault_secret_id = p_secret_id
  ) then
    raise exception 'Secret de stockage introuvable';
  end if;
  select decrypted_secret into v_secret
  from vault.decrypted_secrets
  where id = p_secret_id;
  if v_secret is null then raise exception 'Secret indisponible'; end if;
  return v_secret;
end;
$$;

revoke all on function blump_private.store_storage_secret(text,text,text) from public, anon, authenticated;
revoke all on function blump_private.read_storage_secret(uuid) from public, anon, authenticated;
grant execute on function blump_private.store_storage_secret(text,text,text) to service_role;
grant execute on function blump_private.read_storage_secret(uuid) to service_role;

comment on table blump_private.storage_routes is
  'Owner-controlled mapping from CENTRAL BLUMP logical namespaces to verified storage accounts.';
comment on column blump_private.storage_accounts.vault_secret_id is
  'Reference to encrypted S3 credentials in Supabase Vault; never store credentials in metadata.';
