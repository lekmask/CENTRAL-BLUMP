import { verifySignedEnvelope } from "./integration-protocol.mjs";
import { claimGatewayNonce } from "./replay-guard.mjs";

/**
 * Verify the signed envelope before consuming its nonce. Callers must only
 * process the requested capability when this function returns ok: true.
 */
export async function verifyAndClaimGatewayEnvelope(envelope, publicKey, rpc, options = {}) {
  const verified = await verifySignedEnvelope(envelope, publicKey, options);
  if (!verified.ok) return verified;

  const claimed = await claimGatewayNonce(envelope, rpc, { now: options.now ?? Date.now() });
  if (!claimed.ok) return claimed;

  return { ok: true, capability: verified.capability };
}
