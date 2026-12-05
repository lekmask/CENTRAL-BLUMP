import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../../supabase/functions/central-assistant/index.ts", import.meta.url), "utf8");

assert.ok(source.includes('match(/^Bearer\\s+(.+)$/i)'), "Bearer parser must accept whitespace after the scheme");
assert.ok(!source.includes('match(/^Bearer\\\\s+(.+)$/i)'), "Bearer parser must not expect a literal backslash");
assert.ok(source.includes('].join("\\n")'), "System prompt lines must be joined with real newline separators");
assert.ok(!source.includes('].join("\\\\n")'), "System prompt must not contain literal backslash-n separators");
