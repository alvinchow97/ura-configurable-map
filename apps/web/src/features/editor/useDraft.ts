import type { Configuration } from "@configurable-map/config-schema";
import { useCallback, useMemo, useState } from "react";

/**
 * An editable copy of a saved configuration's body. The map previews the draft while
 * editing, and the saved configuration is untouched until "Save as…" (#13).
 *
 * The draft is tied to the configuration it was started from. If the base changes
 * (another configuration picked), the draft resets to the new base.
 */
export const useDraft = (base: { id: string; body: Configuration } | undefined) => {
  const [draft, setDraftState] = useState<{ baseId: string; body: Configuration } | null>(null);

  const current = draft && base && draft.baseId === base.id ? draft.body : null;

  const setDraft = useCallback(
    (update: (body: Configuration) => Configuration) => {
      if (!base) return;
      setDraftState((prev) => {
        const from = prev && prev.baseId === base.id ? prev.body : base.body;
        return { baseId: base.id, body: update(from) };
      });
    },
    [base],
  );

  const reset = useCallback(() => setDraftState(null), []);

  // Structural comparison: undoing an edit by hand also counts as "no changes".
  const isDirty = useMemo(
    () =>
      current !== null &&
      base !== undefined &&
      JSON.stringify(current) !== JSON.stringify(base.body),
    [current, base],
  );

  return { body: current ?? base?.body, isDirty, setDraft, reset };
};
