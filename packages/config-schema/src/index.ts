// Public API of the shared configuration contract. Consumed as TypeScript source by
// apps/web (types only, so no Zod in the bundle) and by apps/api (runtime validation and,
// from #5, OpenAPI via z.toJSONSchema).
export {
  CONFIGURATION_SCHEMA_VERSION,
  LIMITS,
  colorRampSchema,
  colorStopSchema,
  configurationSchema,
  sizeRampSchema,
  sizeStopSchema,
  symbolConfigSchema,
  tableConfigSchema,
  type ColorStop,
  type Configuration,
  type SizeStop,
} from "./configuration.ts";
export { isNumericField, type DatasetField } from "./fields.ts";
export {
  createConfigurationSchema,
  formatIssues,
  formatPath,
  validateConfiguration,
  type ConfigurationIssue,
  type ValidationResult,
} from "./validate.ts";
export {
  LIST_SCOPES,
  VISIBILITIES,
  configurationListResponseSchema,
  configurationResponseSchema,
  configurationSummarySchema,
  createConfigurationRequestSchema,
  ownerSchema,
  problemIssueSchema,
  problemSchema,
  type ConfigurationListResponse,
  type ConfigurationResponse,
  type ConfigurationSummary,
  type CreateConfigurationRequest,
  type ListScope,
  type Owner,
  type Problem,
  type ProblemIssue,
  type Visibility,
} from "./api.ts";
