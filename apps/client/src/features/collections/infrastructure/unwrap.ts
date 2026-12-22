import type { Safe } from '@repo/utils';

/** The data of an API answer; its error is thrown, for React Query to catch. */
export function unwrap<T>(result: Safe<T>): T {
  if (!result.success) throw new Error(result.error);
  return result.data;
}
