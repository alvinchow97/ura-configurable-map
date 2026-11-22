import Collection from "@arcgis/core/core/Collection";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import UniqueValueRenderer from "@arcgis/core/renderers/UniqueValueRenderer";
import type { ColorVariableProperties } from "@arcgis/core/renderers/visualVariables/ColorVariable";
import type { SizeVariableProperties } from "@arcgis/core/renderers/visualVariables/SizeVariable";
import SimpleMarkerSymbol from "@arcgis/core/symbols/SimpleMarkerSymbol";
import FieldColumnTemplate from "@arcgis/core/widgets/FeatureTable/support/FieldColumnTemplate";
import TableTemplate from "@arcgis/core/widgets/FeatureTable/support/TableTemplate";
import type { Configuration } from "@configurable-map/config-schema";

// The Configuration type now comes from the shared schema package (the web/API contract).
// Its v1 shape is identical to the starter's original type, so configure() is unchanged.
// It's a type-only import, so Zod is not added to the web bundle.
export type { Configuration };

export const configure = (
  layer: FeatureLayer,
  table: HTMLArcgisFeatureTableElement,
  config: Configuration,
) => {
  const { symbolConfig, tableConfig } = config;

  const visualVariables: Array<
    (SizeVariableProperties & { type: "size" }) | (ColorVariableProperties & { type: "color" })
  > = [];
  if (symbolConfig.size) {
    visualVariables.push({
      type: "size",
      field: symbolConfig.size.field,
      stops: symbolConfig.size.stops,
    });
  }
  if (symbolConfig.color) {
    visualVariables.push({
      type: "color",
      field: symbolConfig.color.field,
      stops: symbolConfig.color.stops,
    });
  }

  const primaryField = symbolConfig.color?.field ?? symbolConfig.size?.field ?? layer.objectIdField;

  const renderer = new UniqueValueRenderer({
    field: primaryField,
    defaultSymbol: new SimpleMarkerSymbol({
      color: "#2b8a3e",
      size: 6,
      outline: { color: "white", width: 0.5 },
    }),
    uniqueValueInfos: [],
    visualVariables,
  });
  layer.renderer = renderer;

  table.tableTemplate = new TableTemplate({
    columnTemplates: tableConfig.columns.map(
      (fieldName) => new FieldColumnTemplate({ fieldName, visible: true }),
    ),
  });
  table.hiddenFields = new Collection<string>();
};
