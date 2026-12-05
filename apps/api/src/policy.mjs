const SENSITIVE = new Set([
  "delete_file",
  "disconnect_account",
  "restore_backup",
  "share_externally",
  "rotate_credentials",
  "purge_trash"
]);

// Only explicitly listed, read-only actions may pass without an OWNER approval.
// New action names are denied by default until they have been reviewed here.
const READ_ONLY = new Set([
  "list_files",
  "list_agents",
  "list_storage_accounts",
  "list_memories",
  "read_metadata",
  "search_files",
  "list_audit_events"
]);

export function evaluateAction({ action, actorRole }) {
  if (typeof action !== "string" || !action.trim()) {
    return { allowed: false, requiresOwnerApproval: false, reason: "invalid_action" };
  }

  const normalizedAction = action.trim();

  if (SENSITIVE.has(normalizedAction) || normalizedAction.startsWith("admin:")) {
    return {
      allowed: false,
      requiresOwnerApproval: true,
      reason: "owner_approval_required"
    };
  }

  if (READ_ONLY.has(normalizedAction)) {
    return {
      allowed: true,
      requiresOwnerApproval: false,
      reason: "read_only_allowlisted"
    };
  }

  return {
    allowed: false,
    requiresOwnerApproval: false,
    reason: "action_not_allowlisted"
  };
}
