/**
 * The current (stub) user's id, sent as X-User-Id. Anonymous (null) until #14 adds the
 * user switcher, which will keep the chosen user in localStorage and return it from here.
 * Components already read identity only through this hook, so #14 changes nothing else.
 */
export const useCurrentUserId = (): string | null => null;
