import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { toSaveFormErrors, type SaveFormErrors } from "./saveErrors.ts";

const NAME_MAX = 100;
const DESCRIPTION_MAX = 500;

type Props = {
  /** Suggested name, e.g. "Standard view (copy)". */
  initialName: string;
  /** Resolves when saved and rejects with the API error otherwise. */
  onSave: (values: { name: string; description: string | null }) => Promise<unknown>;
  onCancel: () => void;
  /** Explains why saving can't work yet (e.g. no user chosen), instead of failing on submit. */
  blockedReason?: string | null;
};

/**
 * "Save as…": names a new configuration and saves it through the API (#13).
 * A native <dialog> shown with showModal(), so it's modal, traps focus and closes on Escape
 * for free. Server errors appear next to the field they're about.
 */
export const SaveDialog = ({ initialName, onSave, onCancel, blockedReason }: Props) => {
  const ids = { title: useId(), name: useId(), description: useId() };
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<SaveFormErrors>({ general: [] });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    // jsdom (tests) lacks showModal. A plain `open` dialog is enough there.
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    // Select the suggested name, so typing replaces it and arrow keys can keep it.
    nameRef.current?.focus();
    nameRef.current?.select();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setErrors({ name: "Give the configuration a name.", general: [] });
      return;
    }
    setSaving(true);
    setErrors({ general: [] });
    try {
      await onSave({ name: trimmed, description: description.trim() || null });
    } catch (error) {
      setErrors(toSaveFormErrors(error));
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="dialog"
      aria-labelledby={ids.title}
      // Escape fires "cancel". Route it through onCancel, so React state owns open/close.
      onCancel={(event) => {
        event.preventDefault();
        if (!saving) onCancel();
      }}
    >
      <form onSubmit={submit} noValidate>
        <h2 id={ids.title}>Save as new configuration</h2>
        <p className="editor__meta">
          Saved as <strong>private</strong>: only you can see it until you publish it.
        </p>

        <label htmlFor={ids.name}>Name</label>
        <input
          ref={nameRef}
          id={ids.name}
          value={name}
          maxLength={NAME_MAX}
          required
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={errors.name ? `${ids.name}-error` : undefined}
          onChange={(event) => setName(event.target.value)}
        />
        {errors.name && (
          <span id={`${ids.name}-error`} className="field-error" role="alert">
            {errors.name}
          </span>
        )}

        <label htmlFor={ids.description}>
          Description <span className="editor__meta">(optional)</span>
        </label>
        <textarea
          id={ids.description}
          value={description}
          maxLength={DESCRIPTION_MAX}
          rows={3}
          aria-invalid={errors.description ? true : undefined}
          onChange={(event) => setDescription(event.target.value)}
        />
        {errors.description && (
          <span className="field-error" role="alert">
            {errors.description}
          </span>
        )}

        {errors.general.length > 0 && (
          <ul className="dialog__errors" role="alert">
            {errors.general.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        )}
        {blockedReason && <p className="dialog__hint">{blockedReason}</p>}

        <div className="dialog__actions">
          <button type="button" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="button--primary" disabled={saving || !!blockedReason}>
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </dialog>
  );
};
