/**
 * Fail closed on Supabase writes: never report success after a database error.
 */
export async function requireDbSuccess(operation, errorCode) {
  const result = await operation;
  if (!result || result.error) {
    throw new Error(errorCode);
  }
  return result.data ?? null;
}
