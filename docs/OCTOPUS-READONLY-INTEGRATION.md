# OCTOPUS OS read-only integration endpoint

This function provides a deliberately narrow server-to-server health check for the OCTOPUS OS control plane.

## Verified deployment state (2026-12-12)

The Supabase project `mudinaanjnmzsnqeqfvo` currently lists `octopus-integration-status` as **ACTIVE**, version 1, with `verify_jwt=false`. JWT verification is disabled for this function only because the function performs its own HMAC authentication. All other Edge Functions retain their own JWT settings.

Endpoint:

`https://mudinaanjnmzsnqeqfvo.supabase.co/functions/v1/octopus-integration-status`

The function is health-only. A successful response reports `readOnly:true`, `writesEnabled:false`, `storageConnected:false`, `memoryConnected:false`, and `agentsExecutionEnabled:false`. It does not expose storage inventory, memory records, user data, Blomp credentials or agent execution.

## Security boundary

- Method: GET only. Other methods return `405 METHOD_NOT_ALLOWED`.
- Authentication: HMAC-SHA256 using `OCTOPUS_CENTRAL_HMAC_SECRET`, a random secret of at least 32 characters.
- Required headers: `x-octopus-timestamp` and `x-octopus-signature`.
- Required query parameter: a 16-byte hexadecimal nonce (32 lowercase hex characters).
- Signed message: timestamp, HTTP method, request pathname and nonce, separated by newlines.
- Timestamp tolerance: 60 seconds.
- Signature comparison is constant-time.
- The function has **no persistent nonce/replay cache**. This endpoint is an idempotent health-only GET with no side effects; the nonce and short timestamp window bind the request but do not provide durable one-time replay prevention. Do not reuse this protocol for writes or sensitive reads. Any future state-changing endpoint must implement persistent atomic replay protection before activation.
- No Supabase service-role key, user JWT, Blomp credential, file metadata or personal data is returned.

The endpoint reports `storageConnected:false`, `memoryConnected:false` and `agentsExecutionEnabled:false` until those services are independently verified and deliberately exposed through separately reviewed endpoints.

## Deployment and configuration

The function is already deployed in the active CENTRAL BLUMP project. Do not redeploy it solely to change documentation.

1. Set the same high-entropy `OCTOPUS_CENTRAL_HMAC_SECRET` as a server-side secret in the CENTRAL BLUMP Supabase project and OCTOPUS gateway environment. Never put it in a `VITE_*` variable or commit it.
2. Keep the Supabase function's JWT verification disabled only for this function; its HMAC check is the authentication boundary. Do not disable JWT verification for other functions.
3. OCTOPUS server variables:
   - `CENTRAL_BLOMP_STATUS_URL=https://mudinaanjnmzsnqeqfvo.supabase.co/functions/v1/octopus-integration-status`
   - `CENTRAL_BLOMP_HMAC_SECRET=<same random secret>`
4. Test valid signature, invalid signature, expired timestamp, wrong nonce format, wrong method and unavailable endpoint.
5. Keep all write operations disabled. This endpoint is only a connection health check.

## Configuration verification status

Vercel has a sensitive `CENTRAL_BLOMP_HMAC_SECRET` variable record for Preview and Production. The secret value was not read during the audit. An unauthenticated request to the deployed endpoint returned HTTP 503. The deployed function returns `INTEGRATION_NOT_CONFIGURED` when `OCTOPUS_CENTRAL_HMAC_SECRET` is absent or shorter than 32 characters. The Supabase-side secret is therefore missing or invalid. No secret value was read or exposed; a successful authenticated handshake is not possible yet.

The connector must remain fail-closed and report disconnected/unverified until the same high-entropy secret is securely configured on both sides and positive/negative tests pass.

## Required tests

- Valid HMAC, valid timestamp and valid nonce return HTTP 200 with health-only metadata.
- Missing/short secret returns HTTP 503 `INTEGRATION_NOT_CONFIGURED`.
- Missing or malformed headers/nonce return HTTP 401.
- Expired timestamp returns HTTP 401 `SIGNATURE_EXPIRED`.
- Incorrect signature returns HTTP 401 `INVALID_SIGNATURE`.
- Non-GET request returns HTTP 405.
- Unavailable function or timeout is reported as disconnected by OCTOPUS.
- OCTOPUS must reject redirects, unexpected upstream identity, write-enabled flags, or any response claiming storage, memory or agent execution is enabled.

## Rollback

Remove the two OCTOPUS server environment variables or disable this Edge Function. No database migration or storage operation is involved. Keep JWT verification enabled for all other functions.
