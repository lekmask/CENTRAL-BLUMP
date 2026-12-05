import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./index.ts", import.meta.url), "utf8");

test("Blomp manager fails closed when audit insertion fails", () => {
  assert.match(source, /requireDbSuccess\(admin\.from\("audit_events"\)\.insert/);
  assert.doesNotMatch(source, /if \(error\) console\.error\("CENTRAL BLUMP storage audit write failed\."/);
});

test("Blomp manager has no unchecked direct database mutations", () => {
  assert.doesNotMatch(source, /^\s*await admin\.from\([^\n]+\)\.(insert|update|upsert|delete)/m);
});

test("disable action closes writes before disabling account and deleting routes", () => {
  const block = source.slice(source.indexOf('if (action === "disable")'), source.indexOf('const resolved = await resolveAccount'));
  assert.ok(block.indexOf("STORAGE_POLICY_DISABLE_FAILED") < block.indexOf("STORAGE_DISABLE_FAILED"));
  assert.ok(block.indexOf("STORAGE_DISABLE_FAILED") < block.indexOf("STORAGE_ROUTE_DELETE_FAILED"));
});

test("route changes disable writes before replacing the route", () => {
  const block = source.slice(source.indexOf('if (action === "set-route")'), source.indexOf('if (action === "set-writes")'));
  assert.ok(block.indexOf("STORAGE_POLICY_DISABLE_FAILED") < block.indexOf("STORAGE_ROUTE_UPDATE_FAILED"));
});
