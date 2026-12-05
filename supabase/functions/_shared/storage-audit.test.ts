import { assertEquals, assertRejects } from "jsr:@std/assert";
import { requireDbSuccess } from "./storage-audit.ts";

Deno.test("requireDbSuccess returns data when Supabase confirms the write", async () => {
  const data = { id: "row-1" };
  assertEquals(await requireDbSuccess(Promise.resolve({ data, error: null }), "WRITE_FAILED"), data);
});

Deno.test("requireDbSuccess accepts a successful no-returning write", async () => {
  assertEquals(await requireDbSuccess(Promise.resolve({ data: null, error: null }), "WRITE_FAILED"), null);
});

Deno.test("requireDbSuccess throws instead of swallowing a database error", async () => {
  await assertRejects(
    () => requireDbSuccess(Promise.resolve({ data: null, error: { message: "simulated outage" } }), "AUDIT_FAILED"),
    Error,
    "AUDIT_FAILED"
  );
});
