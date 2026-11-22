// The HTTP contract lives in the shared package, so apps/web uses the same types.
// Re-exported here under the API's names.
export {
  configurationListResponseSchema,
  configurationResponseSchema,
  configurationSummarySchema,
  createConfigurationRequestSchema,
  LIST_SCOPES,
  ownerSchema,
  type ConfigurationResponse as ConfigurationDto,
  type ConfigurationSummary as ConfigurationSummaryDto,
  type ListScope,
} from "@configurable-map/config-schema";
