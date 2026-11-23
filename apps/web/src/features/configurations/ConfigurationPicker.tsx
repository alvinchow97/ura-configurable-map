import type { ConfigurationSummary } from "@configurable-map/config-schema";
import { useId } from "react";
import { groupConfigurations } from "./group.ts";

type Props = {
  items: readonly ConfigurationSummary[] | undefined;
  currentUserId: string | null;
  /** The applied configuration's id. */
  value: string | null;
  onChange: (id: string) => void;
  isLoading: boolean;
  /** The list failed to load. The applied configuration is unaffected. */
  hasError: boolean;
  disabled?: boolean;
};

/**
 * Chooses which saved configuration to apply. It's a native <select> with <optgroup>s:
 * accessible and keyboard-friendly by default, and a dozen configs need no search.
 * Extension: a searchable combobox if the catalogue grows.
 */
export const ConfigurationPicker = ({
  items,
  currentUserId,
  value,
  onChange,
  isLoading,
  hasError,
  disabled,
}: Props) => {
  const id = useId();
  const groups = groupConfigurations(items ?? [], currentUserId);
  // Keep the applied config selectable even before the list arrives or if it's missing
  // from the list, so the <select> never shows a different value from what's on the map.
  const known = new Set((items ?? []).map((i) => i.id));

  return (
    <div className="picker">
      <label htmlFor={id}>Configuration</label>
      <select
        id={id}
        value={value ?? ""}
        disabled={disabled || isLoading || (hasError && !value)}
        onChange={(event) => onChange(event.target.value)}
      >
        {value === null && <option value="">{isLoading ? "Loading…" : "Choose…"}</option>}
        {value !== null && !known.has(value) && (
          <option value={value}>Current configuration</option>
        )}
        <Group label="Standard" items={groups.standard} />
        <Group label="My configurations" items={groups.mine} />
        <Group label="Shared" items={groups.shared} showOwner />
      </select>
      {hasError && <span className="picker__hint">Couldn&apos;t load the list</span>}
    </div>
  );
};

const Group = ({
  label,
  items,
  showOwner = false,
}: {
  label: string;
  items: ConfigurationSummary[];
  showOwner?: boolean;
}) =>
  items.length === 0 ? null : (
    <optgroup label={label}>
      {items.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
          {item.isDefault ? " (default)" : ""}
          {showOwner && item.owner ? ` by ${item.owner.displayName}` : ""}
          {!showOwner && item.visibility === "published" ? " (published)" : ""}
        </option>
      ))}
    </optgroup>
  );
