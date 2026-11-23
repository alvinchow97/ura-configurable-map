import type { ConfigurationSummary } from "@configurable-map/config-schema";

export type ConfigurationGroups = {
  /** System (predefined) configurations, the default first. */
  standard: ConfigurationSummary[];
  /** The current user's own configurations, private or published. */
  mine: ConfigurationSummary[];
  /** Published by other users. */
  shared: ConfigurationSummary[];
};

/**
 * Splits a `scope=all` list (system + published + the caller's own) into the picker's
 * three groups, keeping the API's order (default → system → newest) within each.
 * One request instead of three, and the grouping is pure, so it's easy to test.
 */
export const groupConfigurations = (
  items: readonly ConfigurationSummary[],
  currentUserId: string | null,
): ConfigurationGroups => {
  const groups: ConfigurationGroups = { standard: [], mine: [], shared: [] };
  for (const item of items) {
    if (item.visibility === "system") groups.standard.push(item);
    else if (currentUserId !== null && item.owner?.id === currentUserId) groups.mine.push(item);
    else if (item.visibility === "published") groups.shared.push(item);
    // Anything else would be someone else's private config, which the API never returns.
  }
  return groups;
};
