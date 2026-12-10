import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../../supabase/functions/central-assistant/index.ts", import.meta.url), "utf8");

assert.ok(source.includes('match(/^Bearer\\s+(.+)$/i)'), "Bearer parser must accept whitespace after the scheme");
assert.ok(!source.includes('match(/^Bearer\\\\s+(.+)$/i)'), "Bearer parser must not expect a literal backslash");
assert.ok(source.includes('].join("\\n")'), "System prompt lines must be joined with real newline separators");
assert.ok(!source.includes('].join("\\\\n")'), "System prompt must not contain literal backslash-n separators");

const ownerGuard = await readFile(new URL("../../migrations/20261210051635_require_owner_aal2.sql", import.meta.url), "utf8");
assert.match(ownerGuard, /coalesce\\(\\(select auth\\.jwt\\(\\)\\)\\s*->>\\s*'aal',\\s*''\\)\\s*=\\s*'aal2'/,
  "CENTRAL BLOMP OWNER authorization must require an AAL2 JWT");
assert.match(ownerGuard, /m\\.status\\s*=\\s*'active'/,
  "Only active OWNER memberships may pass the OWNER guard");
assert.match(ownerGuard, /m\\.role\\s*=\\s*'owner'/,
  "Non-owner memberships must not pass the OWNER guard");
assert.match(ownerGuard, /revoke all on function public\\.is_blump_owner\\(\\) from public, anon/i,
  "Public and anonymous callers must not execute the OWNER guard");
