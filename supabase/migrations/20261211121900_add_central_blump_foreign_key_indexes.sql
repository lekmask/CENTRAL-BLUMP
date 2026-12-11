-- Add covering indexes for foreign keys identified by the Supabase performance advisor.
-- Additive only: no rows or existing indexes are modified.
create index if not exists owner_invites_claimed_user_id_idx
  on blump_private.owner_invites (claimed_user_id);

create index if not exists storage_routes_storage_account_id_idx
  on blump_private.storage_routes (storage_account_id);

create index if not exists blump_assistant_messages_user_id_idx
  on public.blump_assistant_messages (user_id);
