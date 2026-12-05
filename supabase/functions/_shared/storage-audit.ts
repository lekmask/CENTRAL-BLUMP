export type SupabaseWriteResult<T = unknown> = {
  data: T | null;
  error: { message?: string } | null;
};

/**
 * Fail closed on every state-changing Supabase operation. The caller must not
 * report success when the database confirms a write or audit failure.
 */
export async function requireDbSuccess<T>(
  operation: PromiseLike<SupabaseWriteResult<T>>,
  errorCode: string
): Promise<T | null> {
  const result = await operation;
  if (result.error) {
    throw new Error(errorCode);
  }
  return result.data;
}
