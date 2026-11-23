import type { Configuration, DatasetField } from "@configurable-map/config-schema";
import type { ColorRamp, SizeRamp } from "./ramps.ts";
import type { FieldRange } from "../../map/fields.ts";
import { RampEditor } from "./RampEditor.tsx";

type Props = {
  symbolConfig: Configuration["symbolConfig"];
  numericFields: readonly DatasetField[];
  onChange: (
    update: (symbolConfig: Configuration["symbolConfig"]) => Configuration["symbolConfig"],
  ) => void;
  getRange: (field: string) => Promise<FieldRange | null>;
  /** All validation issues for the draft, keyed by full path ("symbolConfig.size.field"). */
  issues: Record<string, string>;
};

/** Point symbology: an optional colour ramp and an optional size ramp (the brief's "size and/or colour"). */
export const SymbologyEditor = ({
  symbolConfig,
  numericFields,
  onChange,
  getRange,
  issues,
}: Props) => (
  <section className="editor__section" aria-labelledby="symbology-heading">
    <h3 id="symbology-heading">Symbology</h3>
    <RampEditor
      kind="color"
      ramp={symbolConfig.color}
      fields={numericFields}
      getRange={getRange}
      issues={scoped(issues, "symbolConfig.color.")}
      // RampEditor keeps kind-correct stops, so narrowing back is safe.
      onChange={(update) =>
        onChange((sc) => withRamp(sc, "color", update(sc.color) as ColorRamp | undefined))
      }
    />
    <RampEditor
      kind="size"
      ramp={symbolConfig.size}
      fields={numericFields}
      getRange={getRange}
      issues={scoped(issues, "symbolConfig.size.")}
      onChange={(update) =>
        onChange((sc) => withRamp(sc, "size", update(sc.size) as SizeRamp | undefined))
      }
    />
  </section>
);

/** Sets or removes one ramp. An absent key (not `undefined`) keeps the body strict-schema clean. */
const withRamp = <K extends "color" | "size">(
  symbolConfig: Configuration["symbolConfig"],
  key: K,
  ramp: Configuration["symbolConfig"][K],
): Configuration["symbolConfig"] => {
  const next = { ...symbolConfig };
  delete next[key];
  return ramp ? { ...next, [key]: ramp } : next;
};

/** Issues under `prefix`, re-keyed relative to it ("symbolConfig.size.stops[0].size" → "stops[0].size"). */
export const scoped = (issues: Record<string, string>, prefix: string) =>
  Object.fromEntries(
    Object.entries(issues)
      .filter(([path]) => path.startsWith(prefix))
      .map(([path, message]) => [path.slice(prefix.length), message]),
  );
