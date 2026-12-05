import test from "node:test";
import assert from "node:assert/strict";
import { requireDbSuccess } from "./storage-audit.js";

test("requireDbSuccess returns data when Supabase confirms the write", async () => {
  const data = { id: "row-1" };
  assert.deepEqual(await requireDbSuccess(Promise.resolve({ data, error: null }), "WRITE_FAILED"), data);
});

test("requireDbSuccess accepts a successful no-returning write", async () => {
  assert.equal(await requireDbSuccess(Promise.resolve({ data: null, error: null }), "WRITE_FAILED"), null);
});

test("requireDbSuccess throws instead of swallowing a database error", async () => {
  await assert.rejects(
    () => requireDbSuccess(Promise.resolve({ data: null, error: { message: "simulated outage" } }), "AUDIT_FAILED"),
    { message: "AUDIT_FAILED" }
  );
});
