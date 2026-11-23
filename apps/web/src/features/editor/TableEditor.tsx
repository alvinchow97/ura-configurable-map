import type { DatasetField } from "@configurable-map/config-schema";
import { useId, useState } from "react";
import {
  buildColumnRows,
  matchesFilter,
  moveColumn,
  setColumnVisible,
  showAllColumns,
} from "./columns.ts";

type Props = {
  columns: readonly string[];
  /** All layer fields (any type can be a column). */
  fields: readonly DatasetField[];
  onChange: (update: (columns: string[]) => string[]) => void;
  /** Issues keyed by path relative to tableConfig.columns: "" or "[2]". */
  issues: Record<string, string>;
};

/**
 * Which attributes the table shows, and in what order. Visible columns come first, in
 * table order, with up/down buttons. Hidden fields follow. Rows are keyed by field name,
 * so a moved row keeps its DOM node and keyboard focus stays on the button just used.
 * Extension: drag-and-drop reordering on top of the same moveColumn().
 */
export const TableEditor = ({ columns, fields, onChange, issues }: Props) => {
  const filterId = useId();
  const [filter, setFilter] = useState("");
  const rows = buildColumnRows(columns, fields).filter((row) => matchesFilter(row, filter));
  const visibleCount = columns.length;

  return (
    <section className="editor__section" aria-labelledby="table-heading">
      <h3 id="table-heading">Attribute table</h3>
      <p className="editor__meta">
        {visibleCount} of {fields.length} fields shown. The table shows them in this order.
      </p>

      <div className="columns__toolbar">
        <label htmlFor={filterId} className="visually-hidden">
          Filter fields
        </label>
        <input
          id={filterId}
          type="search"
          placeholder="Filter fields…"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
        <button
          type="button"
          disabled={visibleCount === fields.length}
          onClick={() => onChange((current) => showAllColumns(current, fields))}
        >
          Show all
        </button>
      </div>
      <Issue message={issues[""]} />

      <ul className="columns" aria-label="Table columns">
        {rows.map((row) => (
          <li key={row.name} className={row.visible ? "columns__row" : "columns__row is-hidden"}>
            <label className="columns__label">
              <input
                type="checkbox"
                checked={row.visible}
                onChange={(event) =>
                  onChange((current) => setColumnVisible(current, row.name, event.target.checked))
                }
              />
              <span>
                {row.label}
                {row.unavailable && <em> (not in the layer)</em>}
              </span>
            </label>
            {row.visible && (
              <span className="columns__move">
                <button
                  type="button"
                  aria-label={`Move ${row.name} up`}
                  title="Move up"
                  disabled={row.position === 0}
                  onClick={() => onChange((current) => moveColumn(current, row.name, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Move ${row.name} down`}
                  title="Move down"
                  disabled={row.position === visibleCount - 1}
                  onClick={() => onChange((current) => moveColumn(current, row.name, 1))}
                >
                  ↓
                </button>
              </span>
            )}
            <Issue message={row.visible ? issues[`[${row.position}]`] : undefined} />
          </li>
        ))}
        {rows.length === 0 && <li className="editor__meta">No fields match “{filter}”.</li>}
      </ul>
    </section>
  );
};

const Issue = ({ message }: { message: string | undefined }) =>
  message ? (
    <span className="field-error" role="alert">
      {message}
    </span>
  ) : null;
