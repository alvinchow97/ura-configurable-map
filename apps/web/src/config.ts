/**
 * The dataset this app displays. The API stores the same id and layer URL
 * (datasets.layer_url). Extension: fetch the layer URL from the API too, to support
 * multiple datasets.
 */
export const DATASET_ID = "landscape-trees";

// This is a REST API: open the URL in a browser to see the layer's fields.
export const FEATURE_LAYER_URL =
  "https://services.arcgis.com/V6ZHFr6zdgNZuVG0/arcgis/rest/services/Landscape_Trees/FeatureServer/0";
