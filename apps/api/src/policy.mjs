const SENSITIVE = new Set(["delete_file", "disconnect_account", "restore_backup", "share_externally", "rotate_credentials", "purge_trash"]);

export function evaluateAction({ action, actorRole }) {
  if (typeof action !== "string" || !action.trim()) return { allowed: false, reason: "invalid_action" };
  if (SENSITIVE.has(action)) return { allowed: false, requiresOwnerApproval: true, reason: "owner_approval_required" };
  if (actorRole !== "owner" && action.startsWith("admin:")) return { allowed: false, reason: "insufficient_role" };
  return { allowed: true, requiresOwnerApproval: false, reason: "policy_allowed" };
}
