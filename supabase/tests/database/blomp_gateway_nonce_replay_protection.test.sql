begin;

select plan(12);

select has_function(
  'public',
  'claim_blomp_gateway_nonce',
  array['text', 'text', 'text', 'timestamp with time zone'],
  'nonce claim RPC exists'
);

select ok(
  has_function_privilege('service_role', 'public.claim_blomp_gateway_nonce(text,text,text,timestamp with time zone)', 'EXECUTE'),
  'service_role can execute nonce claim RPC'
);

select ok(
  not has_function_privilege('authenticated', 'public.claim_blomp_gateway_nonce(text,text,text,timestamp with time zone)', 'EXECUTE'),
  'authenticated cannot execute nonce claim RPC'
);

select ok(
  not has_table_privilege('authenticated', 'gateway_private.blomp_gateway_nonce_claims', 'SELECT'),
  'authenticated cannot read nonce claim table'
);

select has_function(
  'public',
  'purge_expired_blomp_gateway_nonces',
  array['integer'],
  'bounded nonce retention RPC exists'
);

select ok(
  has_function_privilege('service_role', 'public.purge_expired_blomp_gateway_nonces(integer)', 'EXECUTE'),
  'service_role can execute nonce retention RPC'
);

select ok(
  not has_function_privilege('authenticated', 'public.purge_expired_blomp_gateway_nonces(integer)', 'EXECUTE'),
  'authenticated cannot execute nonce retention RPC'
);

insert into gateway_private.blomp_gateway_nonce_claims (
  source_system, signature_kid, nonce_sha256, expires_at
) values (
  'CASH_ZONE', 'pgtap-expired', repeat('d', 64),
  pg_catalog.clock_timestamp() - interval '1 minute'
);

set local role service_role;

select is(
  public.claim_blomp_gateway_nonce(
    'CASH_ZONE',
    'pgtap-v1',
    repeat('a', 64),
    pg_catalog.clock_timestamp() + interval '1 minute'
  ),
  true,
  'first claim succeeds'
);

select is(
  public.claim_blomp_gateway_nonce(
    'CASH_ZONE',
    'pgtap-v1',
    repeat('a', 64),
    pg_catalog.clock_timestamp() + interval '1 minute'
  ),
  false,
  'duplicate claim is rejected atomically'
);

select is(
  public.purge_expired_blomp_gateway_nonces(10),
  1,
  'bounded retention removes one expired nonce claim'
);

select throws_ok(
  $$ select public.claim_blomp_gateway_nonce(
    'CASH_ZONE', 'pgtap-v1', repeat('b', 64), pg_catalog.clock_timestamp() - interval '1 second'
  ) $$,
  '22023',
  'invalid_gateway_nonce_claim',
  'expired claim is rejected'
);

select throws_ok(
  $$ select public.claim_blomp_gateway_nonce(
    'OTHER', 'pgtap-v1', repeat('c', 64), pg_catalog.clock_timestamp() + interval '1 minute'
  ) $$,
  '22023',
  'invalid_gateway_nonce_claim',
  'unexpected source system is rejected'
);

reset role;

select * from finish();
rollback;
