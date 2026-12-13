begin;

select plan(8);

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
