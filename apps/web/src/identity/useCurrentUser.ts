import { useSyncExternalStore } from "react";

/**
 * ⚠️ Stub identity (decision D4): the "current user" is just an id kept in localStorage and
 * sent as X-User-Id. It's not authentication. Components read identity only through
 * this module, so real auth (e.g. OIDC) replaces it without touching them.
 * #14 adds the visible user switcher on top of setCurrentUserId().
 */
const STORAGE_KEY = "configurable-map:userId";
const CHANGE_EVENT = "configurable-map:user-change";

const read = (): string | null => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || null;
  } catch {
    return null; // storage blocked (e.g. some private modes): anonymous
  }
};

const subscribe = (onChange: () => void) => {
  // "storage" covers other tabs. The custom event covers this tab.
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
};

/** The current user's id, or null when anonymous. Re-renders when it changes in any tab. */
export const useCurrentUserId = (): string | null =>
  useSyncExternalStore(subscribe, read, () => null);

export const setCurrentUserId = (id: string | null) => {
  try {
    if (id) window.localStorage.setItem(STORAGE_KEY, id);
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the change can't persist, but this tab still updates below.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
};
