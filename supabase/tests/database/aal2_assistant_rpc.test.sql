begin;

create extension if not exists pgtap with schema extensions;

select plan(25);

-- Synthetic identities only. These rows exist in the disposable local database.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, created_at, updated_at,
  raw_app_meta_data, raw_user_meta_data
) values
(
  '10000000-0000-4000-8000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'owner-aal2-test@example.invalid', '',
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
),
(
  '10000000-0000-4000-8000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'non-owner-test@example.invalid', '',
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
),
(
  '10000000-0000-4000-8000-000000000003',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated', 'suspended-owner-test@example.invalid', '',
  now(), now(), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb
);

insert into blump_private.owner_memberships (user_id, role, status, display_label)
values
 ('10000000-0000-4000-8000-000000000001', 'owner', 'active', 'Synthetic local test OWNER'),
 ('10000000-0000-4000-8000-000000000003', 'owner', 'suspended', 'Synthetic suspended OWNER');

insert into public.blump_assistant_conversations (id, user_id, agent_slug)
values
(
  '20000000-0000-4000-8000-000000000001',
  '10000000-0000-4000-8000-000000000001',
  'central-director'
),
(
  '20000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002',
  'central-director'
);

select ok(
  not has_function_privilege('anon', 'public.append_blump_assistant_messages(uuid,uuid,text,text)', 'EXECUTE'),
  'anon cannot execute append RPC'
);
select ok(
  not has_function_privilege('anon', 'public.get_blump_agent_prompt(text)', 'EXECUTE'),
  'anon cannot execute prompt RPC'
);
select ok(
  not has_function_privilege('anon', 'public.get_or_create_blump_assistant_conversation(text)', 'EXECUTE'),
  'anon cannot execute conversation RPC'
);
select ok(
  has_function_privilege('authenticated', 'public.append_blump_assistant_messages(uuid,uuid,text,text)', 'EXECUTE'),
  'authenticated may call append RPC but remains subject to its internal AAL2/OWNER guard'
);
select ok(
  has_function_privilege('authenticated', 'public.get_blump_agent_prompt(text)', 'EXECUTE'),
  'authenticated may call prompt RPC but remains subject to its internal AAL2/OWNER guard'
);
select ok(
  has_function_privilege('authenticated', 'public.get_or_create_blump_assistant_conversation(text)', 'EXECUTE'),
  'authenticated may call conversation RPC but remains subject to its internal AAL2/OWNER guard'
);

select ok(
  (select column_default = '''invited''::text'
   from information_schema.columns
   where table_schema = 'blump_private'
     and table_name = 'owner_memberships'
     and column_name = 'status'),
  'new OWNER memberships default to invited, not active'
);

select ok(
  exists (
    select 1
    from pg_class as relation
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'blump_private'
      and relation.relname = 'owner_invites'
      and relation.relrowsecurity
  ),
  'OWNER invites table has row-level security enabled'
);

select ok(
  not has_table_privilege('anon', 'blump_private.owner_invites', 'SELECT')
  and not has_table_privilege('authenticated', 'blump_private.owner_invites', 'SELECT')
  and has_table_privilege('service_role', 'blump_private.owner_invites', 'SELECT'),
  'OWNER invites table is readable only by service_role'
);

select ok(
  not has_function_privilege('anon', 'blump_private.claim_owner_invite(uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'blump_private.claim_owner_invite(uuid)', 'EXECUTE')
  and has_function_privilege('service_role', 'blump_private.claim_owner_invite(uuid)', 'EXECUTE'),
  'atomic OWNER invite claim is executable only by service_role'
);

set local role authenticated;

-- No JWT identity must be rejected.
select set_config('request.jwt.claims', '{}', true);
select throws_ok(
  $$select * from public.get_blump_agent_prompt('central-director')$$,
  'P0001', 'Accès OWNER requis',
  'missing JWT identity cannot read the agent prompt'
);

-- A suspended OWNER at AAL2 is not an active OWNER.
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal2"}', true);
select throws_ok(
  $$select * from public.get_blump_agent_prompt('central-director')$$,
  'P0001', 'Accès OWNER requis',
  'suspended OWNER at AAL2 cannot read the agent prompt'
);

-- An active OWNER at AAL1 must still be rejected by every protected RPC.
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}', true);

select throws_ok(
  $$select * from public.get_blump_agent_prompt('central-director')$$,
  'P0001', 'Accès OWNER requis',
  'AAL1 OWNER cannot read the agent prompt'
);
select throws_ok(
  $$select public.get_or_create_blump_assistant_conversation('central-director')$$,
  'P0001', 'Accès OWNER actif requis',
  'AAL1 OWNER cannot create or retrieve a conversation'
);
select throws_ok(
  $$select public.append_blump_assistant_messages(
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'test user message',
    'test assistant message'
  )$$,
  'P0001', 'Accès OWNER actif requis',
  'AAL1 OWNER cannot append messages'
);

-- AAL2 is necessary but not sufficient: membership is also required.
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated","aal":"aal2"}', true);

select throws_ok(
  $$select * from public.get_blump_agent_prompt('central-director')$$,
  'P0001', 'Accès OWNER requis',
  'AAL2 non-OWNER cannot read the agent prompt'
);

-- Only the synthetic active OWNER at AAL2 may proceed.
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}', true);

select lives_ok(
  $$select * from public.get_blump_agent_prompt('central-director')$$,
  'AAL2 active OWNER can read the agent prompt'
);
select lives_ok(
  $$select public.get_or_create_blump_assistant_conversation('central-director')$$,
  'AAL2 active OWNER can get or create own conversation'
);
select lives_ok(
  $$select * from public.get_blump_agent_prompt('central-director-assistant')$$,
  'AAL2 active OWNER can read the assistant prompt'
);
select lives_ok(
  $$select public.get_or_create_blump_assistant_conversation('central-director-assistant')$$,
  'AAL2 active OWNER can get or create an assistant conversation'
);
select lives_ok(
  $$select public.append_blump_assistant_messages(
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'test user message',
    'test assistant message'
  )$$,
  'AAL2 active OWNER can append messages to own conversation'
);
select is(
  (select count(*)::int from public.blump_assistant_messages
   where conversation_id = '20000000-0000-4000-8000-000000000001'),
  2,
  'first request creates exactly two messages'
);
select lives_ok(
  $$select public.append_blump_assistant_messages(
    '20000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    'test user message',
    'test assistant message'
  )$$,
  'replayed request is idempotent'
);
select is(
  (select count(*)::int from public.blump_assistant_messages
   where conversation_id = '20000000-0000-4000-8000-000000000001'),
  2,
  'replayed request does not create duplicate messages'
);
select throws_ok(
  $$select public.append_blump_assistant_messages(
    '20000000-0000-4000-8000-000000000002',
    '30000000-0000-4000-8000-000000000002',
    'cross-user attempt',
    'must be denied'
  )$$,
  'P0001', 'Conversation introuvable',
  'AAL2 OWNER cannot append to another user conversation'
);


select * from finish();
rollback;
