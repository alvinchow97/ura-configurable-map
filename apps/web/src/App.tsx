import { useCallback, useEffect, useState } from "react";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import "@arcgis/map-components/components/arcgis-map";
import "@arcgis/map-components/components/arcgis-legend";
import "@arcgis/map-components/components/arcgis-feature-table";
import "@arcgis/map-components/components/arcgis-expand";
import type { ArcgisMapCustomEvent } from "@arcgis/map-components";
import { useDefaultConfiguration } from "./api/queries.ts";
import { StatusBar } from "./components/StatusBar.tsx";
import { DATASET_ID, FEATURE_LAYER_URL } from "./config.ts";
import { configure } from "./map/configure.ts";

export default function App() {
  const [layer, setLayer] = useState<FeatureLayer | null>(null);
  // Kept in state (not a ref), so mounting the table re-runs the effect that applies the config.
  const [table, setTable] = useState<HTMLArcgisFeatureTableElement | null>(null);

  // First start: load the default configuration from the API (#9).
  // #10 adds choosing another one, and #16 adds opening one from a ?config= link.
  const defaultConfiguration = useDefaultConfiguration(DATASET_ID);
  const activeConfiguration = defaultConfiguration.data;

  // Apply the active configuration whenever it, the layer or the table changes. The
  // starter did this in the table's ref callback, which re-ran on every render.
  useEffect(() => {
    if (layer && table && activeConfiguration) {
      configure(layer, table, activeConfiguration.body);
    }
  }, [layer, table, activeConfiguration]);

  const handleReady = useCallback((event: ArcgisMapCustomEvent<void>) => {
    const view = event.target.view;

    const layer = new FeatureLayer({
      url: FEATURE_LAYER_URL,
      outFields: ["*"],
      popupTemplate: {
        title: "{Cmn_Name} (Tree {Tree_ID})",
        content: [
          {
            type: "fields",
            fieldInfos: [
              { fieldName: "Sci_Name", label: "Scientific name" },
              { fieldName: "Status", label: "Status" },
              { fieldName: "Condition", label: "Condition" },
              { fieldName: "Height", label: "Height (ft)" },
              { fieldName: "Native", label: "Native" },
              { fieldName: "Land_Use", label: "Land use" },
            ],
          },
        ],
      },
    });

    view?.map?.add(layer);
    layer.when(() => {
      if (layer.fullExtent) view?.goTo(layer.fullExtent).catch(() => {});
      setLayer(layer);
    });
  }, []);

  return (
    <div className="app">
      <StatusBar
        configuration={activeConfiguration}
        isLoading={defaultConfiguration.isPending}
        error={defaultConfiguration.error}
        onRetry={() => void defaultConfiguration.refetch()}
      />
      <arcgis-map
        id="map"
        basemap="topo-vector"
        onarcgisViewReadyChange={handleReady}
        style={{ flex: 1, minHeight: 0 }}
      >
        <arcgis-expand slot="bottom-left" expanded>
          <arcgis-legend />
        </arcgis-expand>
      </arcgis-map>
      {layer && (
        <arcgis-feature-table
          ref={setTable}
          referenceElement="map"
          layer={layer}
          style={{ height: "40vh" }}
        />
      )}
    </div>
  );
}
