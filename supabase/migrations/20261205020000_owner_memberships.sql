-- Bind real Supabase Auth identities to CENTRAL BLUMP roles.
-- No owner is assigned by this migration; the first owner must be explicitly verified.
create table if not exists blump_private.owner_memberships (
  user_id uuid primary key references auth.users(id) on delete restrict,
  role text not null default 'owner' check (role in ('owner','administrator','operator','agent','viewer')),
  status text not null default 'invited' check (status in ('invited','active','suspended')),
  display_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table blump_private.owner_memberships enable row level security;
revoke all on blump_private.owner_memberships from public, anon, authenticated;
