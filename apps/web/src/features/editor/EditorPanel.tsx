import type { Configuration, DatasetField } from "@configurable-map/config-schema";
import type { FieldRange } from "../../map/fields.ts";
import { scoped, SymbologyEditor } from "./SymbologyEditor.tsx";
import { TableEditor } from "./TableEditor.tsx";

type Props = {
  baseName: string;
  draft: Configuration;
  isDirty: boolean;
  /** All layer fields (table columns can be any type). */
  fields: readonly DatasetField[];
  /** Numeric fields only (ramps). */
  numericFields: readonly DatasetField[];
  getRange: (field: string) => Promise<FieldRange | null>;
  onChange: (update: (body: Configuration) => Configuration) => void;
  onReset: () => void;
  onClose: () => void;
  /** Opens "Save as…" (#13). */
  onSaveAs: () => void;
  /** Validation issues for the draft, keyed by path ("symbolConfig.size.stops[1].value"). */
  issues: Record<string, string>;
};

/**
 * Side panel for editing a draft of the applied configuration. The map previews the draft
 * live (only while it's valid), and nothing is saved until "Save as…" creates a new
 * configuration. Configurations are immutable, so there's no "Save" over the original.
 */
export const EditorPanel = ({
  baseName,
  draft,
  isDirty,
  fields,
  numericFields,
  getRange,
  onChange,
  onReset,
  onClose,
  onSaveAs,
  issues,
}: Props) => {
  const problemCount = Object.keys(issues).length;
  return (
    <aside className="editor" aria-label="Configuration editor">
      <div className="editor__header">
        <div>
          <h2>Edit configuration</h2>
          <p className="editor__meta">
            Based on <strong>{baseName}</strong>
            {isDirty && <span className="badge badge--warn">unsaved changes</span>}
          </p>
        </div>
        <button type="button" className="icon-button" aria-label="Close editor" onClick={onClose}>
          ×
        </button>
      </div>

      <div className="editor__body">
        <SymbologyEditor
          symbolConfig={draft.symbolConfig}
          numericFields={numericFields}
          getRange={getRange}
          issues={issues}
          onChange={(update) =>
            onChange((body) => ({ ...body, symbolConfig: update(body.symbolConfig) }))
          }
        />
        <TableEditor
          columns={draft.tableConfig.columns}
          fields={fields}
          issues={scoped(issues, "tableConfig.columns")}
          onChange={(update) =>
            onChange((body) => ({
              ...body,
              tableConfig: { ...body.tableConfig, columns: update(body.tableConfig.columns) },
            }))
          }
        />
      </div>

      <div className="editor__footer">
        {problemCount > 0 ? (
          <span className="field-error" role="status">
            Fix {problemCount} {problemCount === 1 ? "problem" : "problems"}: the map shows the last
            valid version.
          </span>
        ) : (
          <span className="editor__meta">
            {isDirty ? "Previewing on the map." : "No changes yet."}
          </span>
        )}
        <span className="editor__actions">
          <button type="button" onClick={onReset} disabled={!isDirty}>
            Reset
          </button>
          <button
            type="button"
            className="button--primary"
            onClick={onSaveAs}
            disabled={problemCount > 0}
            title={problemCount > 0 ? "Fix the problems first" : undefined}
          >
            Save as…
          </button>
        </span>
      </div>
    </aside>
  );
};
