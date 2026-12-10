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
  (select position('invited' in pg_get_expr(d.adbin, d.adrelid)) > 0
   from pg_attribute a
   join pg_class c on c.oid = a.attrelid
   join pg_namespace n on n.oid = c.relnamespace
   join pg_attrdef d on d.adrelid = c.oid and d.adnum = a.attnum
   where n.nspname = 'blump_private'
     and c.relname = 'owner_memberships'
     and a.attname = 'status'),
  'new OWNER memberships default to invited, not active'
);

select ok(
  (select c.relrowsecurity
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'blump_private' and c.relname = 'owner_invites'),
  'OWNER invites table has row-level security enabled'
);

select ok(
  (select not has_table_privilege('anon', c.oid, 'SELECT')
      and not has_table_privilege('authenticated', c.oid, 'SELECT')
      and has_table_privilege('service_role', c.oid, 'SELECT')
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'blump_private' and c.relname = 'owner_invites'),
  'OWNER invites table is readable only by service_role'
);

select ok(
  (select not has_function_privilege('anon', p.oid, 'EXECUTE')
      and not has_function_privilege('authenticated', p.oid, 'EXECUTE')
      and has_function_privilege('service_role', p.oid, 'EXECUTE')
   from pg_proc p
   join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'blump_private'
     and p.proname = 'claim_owner_invite'
     and p.pronargs = 1),
  'atomic OWNER invite claim is executable only by service_role'
);

select * from finish();
rollback;
