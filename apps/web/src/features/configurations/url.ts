import { useCallback, useEffect, useState } from "react";

/**
 * The selected configuration lives in the URL (`?config=<id>`), so a reload keeps it,
 * Back/Forward move between selections, and the URL can be shared (copy button and
 * not-found handling come in #16).
 */
export const CONFIG_PARAM = "config";

export const readConfigParam = (search: string): string | null => {
  const value = new URLSearchParams(search).get(CONFIG_PARAM)?.trim();
  return value ? value : null;
};

/** Returns `href` with ?config set to `id` (or removed when null), other params kept. */
export const withConfigParam = (href: string, id: string | null): string => {
  const url = new URL(href);
  if (id) url.searchParams.set(CONFIG_PARAM, id);
  else url.searchParams.delete(CONFIG_PARAM);
  return url.toString();
};

/** `[selectedId, select]`, synced with the URL. select() pushes a history entry. */
export const useConfigParam = (): [string | null, (id: string | null) => void] => {
  const [selectedId, setSelectedId] = useState(() => readConfigParam(window.location.search));

  useEffect(() => {
    const onPopState = () => setSelectedId(readConfigParam(window.location.search));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const select = useCallback((id: string | null) => {
    if (id === readConfigParam(window.location.search)) return;
    window.history.pushState(null, "", withConfigParam(window.location.href, id));
    setSelectedId(id);
  }, []);

  return [selectedId, select];
};
