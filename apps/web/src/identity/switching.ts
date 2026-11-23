import type { ConfigurationSummary } from "@configurable-map/config-schema";

/**
 * After switching to `nextUserId`, can that user still see the active configuration?
 * A private config is visible to its owner only, so for anyone else the app falls back
 * to the default instead of showing them a 404.
 */
export const isVisibleTo = (
  configuration: Pick<ConfigurationSummary, "visibility" | "owner"> | undefined,
  nextUserId: string | null,
): boolean =>
  !configuration ||
  configuration.visibility !== "private" ||
  (nextUserId !== null && configuration.owner?.id === nextUserId);
