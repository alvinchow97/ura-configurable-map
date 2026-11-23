import type { ColorStop, DatasetField, SizeStop } from "@configurable-map/config-schema";
import { LIMITS } from "@configurable-map/config-schema";
import { useId, useRef } from "react";
import type { FieldRange } from "../../map/fields.ts";
import {
  insertStop,
  newColorRamp,
  newSizeRamp,
  removeStop,
  retargetRamp,
  updateStop,
  type RampKind,
} from "./ramps.ts";

type Stop = ColorStop | SizeStop;
/** A colour or size ramp. Which one is fixed by `kind`, and SymbologyEditor narrows it back. */
export type AnyRamp = { field: string; stops: Stop[] };

type Props = {
  kind: RampKind;
  ramp: AnyRamp | undefined;
  /** Numeric fields only: a ramp needs a number to map to colour or size. */
  fields: readonly DatasetField[];
  /** Functional update, so async range lookups never overwrite newer edits. */
  onChange: (update: (ramp: AnyRamp | undefined) => AnyRamp | undefined) => void;
  getRange: (field: string) => Promise<FieldRange | null>;
  /** Validation messages keyed by path relative to the ramp, e.g. "stops[1].value". */
  issues: Record<string, string>;
};

const LABELS = {
  color: { title: "Colour", toggle: "Colour points by a field", unit: "Colour" },
  size: { title: "Size", toggle: "Size points by a field", unit: "Size (px)" },
} as const;

/** Edits one visual variable: on/off, the driving field, and its stops. */
export const RampEditor = ({ kind, ramp, fields, onChange, getRange, issues }: Props) => {
  const id = useId();
  const labels = LABELS[kind];
  // Ignore range results for a field the user has since moved away from.
  const pendingField = useRef<string | null>(null);

  const create = (field: string, range: FieldRange | null): AnyRamp =>
    kind === "color" ? newColorRamp(field, range) : newSizeRamp(field, range);

  /** Switch to `field`, then refine the stops once its value range is known. */
  const chooseField = async (field: string, fromScratch: boolean) => {
    pendingField.current = field;
    onChange((current) =>
      fromScratch || !current ? create(field, null) : retargetRamp(current, field, null),
    );
    const range = await getRange(field);
    if (!range || pendingField.current !== field) return;
    onChange((current) =>
      current && current.field === field
        ? fromScratch
          ? create(field, range)
          : retargetRamp(current, field, range)
        : current,
    );
  };

  const setStops = (update: (stops: Stop[]) => Stop[]) =>
    onChange((current) => (current ? { ...current, stops: update(current.stops) } : current));

  const enabled = ramp !== undefined;
  const firstField = fields[0]?.name;

  return (
    <fieldset className="ramp">
      <legend>{labels.title}</legend>
      <label className="ramp__toggle">
        <input
          type="checkbox"
          checked={enabled}
          disabled={!enabled && !firstField}
          onChange={(event) => {
            if (event.target.checked && firstField) void chooseField(firstField, true);
            else {
              pendingField.current = null;
              onChange(() => undefined);
            }
          }}
        />
        {labels.toggle}
      </label>

      {ramp && (
        <>
          <div className="ramp__field">
            <label htmlFor={`${id}-field`}>Field</label>
            <select
              id={`${id}-field`}
              value={ramp.field}
              onChange={(event) => void chooseField(event.target.value, false)}
            >
              {!fields.some((f) => f.name === ramp.field) && (
                <option value={ramp.field}>{ramp.field} (unavailable)</option>
              )}
              {fields.map((field) => (
                <option key={field.name} value={field.name}>
                  {field.alias && field.alias !== field.name
                    ? `${field.alias} (${field.name})`
                    : field.name}
                </option>
              ))}
            </select>
            <Issue message={issues["field"]} />
          </div>

          <table className="ramp__stops">
            <thead>
              <tr>
                <th scope="col">Value</th>
                <th scope="col">{labels.unit}</th>
                <th scope="col">
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ramp.stops.map((stop, i) => (
                <tr key={i}>
                  <td>
                    <input
                      type="number"
                      aria-label={`Stop ${i + 1} value`}
                      value={stop.value}
                      onChange={(event) => {
                        const value = event.target.valueAsNumber;
                        if (Number.isFinite(value)) {
                          setStops((stops) => updateStop(stops, i, { value }));
                        }
                      }}
                    />
                    <Issue message={issues[`stops[${i}].value`]} />
                  </td>
                  <td>
                    {"color" in stop ? (
                      <input
                        type="color"
                        aria-label={`Stop ${i + 1} colour`}
                        value={stop.color}
                        onChange={(event) =>
                          setStops((stops) => updateStop(stops, i, { color: event.target.value }))
                        }
                      />
                    ) : (
                      <input
                        type="number"
                        aria-label={`Stop ${i + 1} size`}
                        min={LIMITS.minSize}
                        max={LIMITS.maxSize}
                        value={stop.size}
                        onChange={(event) => {
                          const size = event.target.valueAsNumber;
                          if (Number.isFinite(size)) {
                            setStops((stops) => updateStop(stops, i, { size }));
                          }
                        }}
                      />
                    )}
                    <Issue message={issues[`stops[${i}].${"color" in stop ? "color" : "size"}`]} />
                  </td>
                  <td className="ramp__actions">
                    <button
                      type="button"
                      aria-label={`Add a stop after stop ${i + 1}`}
                      title="Add stop"
                      disabled={ramp.stops.length >= LIMITS.maxStops}
                      onClick={() => setStops((stops) => insertStop(stops, i))}
                    >
                      +
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove stop ${i + 1}`}
                      title="Remove stop"
                      disabled={ramp.stops.length <= LIMITS.minStops}
                      onClick={() => setStops((stops) => removeStop(stops, i))}
                    >
                      −
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Issue message={issues["stops"]} />
        </>
      )}
    </fieldset>
  );
};

const Issue = ({ message }: { message: string | undefined }) =>
  message ? (
    <span className="field-error" role="alert">
      {message}
    </span>
  ) : null;
