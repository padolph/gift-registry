/** What an admin change returns. A field name says which input to fix. */
export type AdminFailure = { success: false; error: string; field?: string; code?: 'SIGN_IN_AGAIN' };
export type AdminResult<T extends object = object> = ({ success: true } & T) | AdminFailure;

export function failure(error: string, field?: string): AdminFailure {
  return { success: false, error, ...(field && { field }) };
}
