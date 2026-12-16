-- Durable replay protection for signed CASH ZONE -> BLOMP gateway envelopes.
-- The raw nonce is never stored; callers submit a SHA-256 hex digest.
create schema if not exists gateway_private;

create table if not exists gateway_private.blomp_gateway_nonce_claims (
  source_system text not null check (source_system = 'CASH_ZONE'),
  signature_kid text not null check (signature_kid ~ '^[A-Za-z0-9_-]{1,64}$'),
  nonce_sha256 text not null check (nonce_sha256 ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  created_at timestamptz not null default pg_catalog.now(),
  primary key (source_system, signature_kid, nonce_sha256)
);

create index if not exists blomp_gateway_nonce_claims_expires_at_idx
  on gateway_private.blomp_gateway_nonce_claims (expires_at);

alter table gateway_private.blomp_gateway_nonce_claims enable row level security;
revoke all on schema gateway_private from public, anon, authenticated;
revoke all on table gateway_private.blomp_gateway_nonce_claims from public, anon, authenticated, service_role;

create or replace function public.claim_blomp_gateway_nonce(
  p_source_system text,
  p_signature_kid text,
  p_nonce_sha256 text,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_claimed boolean := false;
  v_now timestamptz := pg_catalog.clock_timestamp();
begin
  if p_source_system is distinct from 'CASH_ZONE'
     or p_signature_kid is null
     or p_signature_kid !~ '^[A-Za-z0-9_-]{1,64}$'
     or p_nonce_sha256 is null
     or p_nonce_sha256 !~ '^[0-9a-f]{64}$'
     or p_expires_at is null
     or p_expires_at <= v_now
     or p_expires_at > v_now + interval '5 minutes' then
    raise exception 'invalid_gateway_nonce_claim' using errcode = '22023';
  end if;

  insert into gateway_private.blomp_gateway_nonce_claims (
    source_system, signature_kid, nonce_sha256, expires_at
  )
  values (
    p_source_system, p_signature_kid, p_nonce_sha256, p_expires_at
  )
  on conflict (source_system, signature_kid, nonce_sha256) do nothing
  returning true into v_claimed;

  return coalesce(v_claimed, false);
end;
$$;

revoke all on function public.claim_blomp_gateway_nonce(text, text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.claim_blomp_gateway_nonce(text, text, text, timestamptz)
  to service_role;

comment on function public.claim_blomp_gateway_nonce(text, text, text, timestamptz)
  is 'Atomically claims a SHA-256 digest of a signed gateway nonce. First claim succeeds; duplicates fail closed. Service-role only.';
