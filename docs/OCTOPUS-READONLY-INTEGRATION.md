# OCTOPUS OS read-only integration endpoint

This function provides a deliberately narrow server-to-server health check for the OCTOPUS OS control plane.

## Security boundary

- Method: GET only.
- Authentication: HMAC-SHA256 using `OCTOPUS_CENTRAL_HMAC_SECRET`, a random secret of at least 32 characters.
- Required headers: `x-octopus-timestamp` and `x-octopus-signature`.
- Required query parameter: a 16-byte hex `nonce`.
- Signed message: timestamp, HTTP method, request pathname and nonce, separated by newlines.
- Timestamp tolerance: 60 seconds. The nonce is included in the signature; no persistent replay cache is used because this endpoint is an idempotent health-only GET with no side effects.
- No Supabase service-role key, user JWT, Blomp credential, file metadata or personal data is returned.
- This is an idempotent health GET only. It does not expose storage inventory, read memory, start agents, or permit writes.

The endpoint reports `storageConnected:false`, `memoryConnected:false` and `agentsExecutionEnabled:false` until those services are independently verified and deliberately exposed through separately reviewed endpoints.

## Deployment

1. Set the same high-entropy `OCTOPUS_CENTRAL_HMAC_SECRET` as a server-side secret in the CENTRAL BLOMP Supabase project and OCTOPUS gateway environment. Never put it in a `VITE_*` variable or commit it.
2. Deploy this function with Supabase JWT verification disabled for this function only (for example, Supabase CLI `functions deploy octopus-integration-status --no-verify-jwt`). The function performs its own HMAC authentication. Do not disable JWT verification for other functions.
3. Set OCTOPUS server variables:
   - `CENTRAL_BLOMP_STATUS_URL=https://mudinaanjnmzsnqeqfvo.supabase.co/functions/v1/octopus-integration-status`
   - `CENTRAL_BLOMP_HMAC_SECRET=<same random secret>`
4. Test valid signature, invalid signature, expired timestamp, wrong nonce format and unavailable endpoint.
5. Keep all write operations disabled. This endpoint is only a connection health check.

## Rollback

Remove the two OCTOPUS server environment variables or disable this Edge Function. No database migration or storage operation is involved.


## Verified project

The active CENTRAL BLOMP Supabase project is `mudinaanjnmzsnqeqfvo` (region eu-west-3). Its currently deployed Edge Functions are `blomp-storage-manager`, `central-assistant`, and `claim-owner-invite`; this OCTOPUS status function is not deployed yet. The public endpoint URL has been added to the OCTOPUS Vercel project for Preview and Production. The HMAC secret is still missing on both sides, so no live connection is claimed.
