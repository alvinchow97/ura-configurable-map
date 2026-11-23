import type { ConfigurationResponse } from "@configurable-map/config-schema";
import { ApiError } from "../../api/client.ts";
import { withConfigParam } from "./url.ts";

/**
 * Share links (#16) are the app URL plus `?config=<id>`. Anyone who opens one gets that
 * configuration if they can see it: standard and published configs work for everyone,
 * and private ones only for their owner.
 */
export const shareUrlFor = (
  pageHref: string,
  configuration: Pick<ConfigurationResponse, "id" | "isDefault">,
) => {
  const base = withConfigParam(pageHref, null);
  // The default needs no param: the plain app URL already opens it.
  const url = configuration.isDefault ? base : withConfigParam(base, configuration.id);
  return url.replace(/#.*$/, "");
};

/** Who can open a link to this configuration, from the current user's point of view. */
export const shareability = (
  configuration: Pick<ConfigurationResponse, "visibility">,
): "everyone" | "only-you" => (configuration.visibility === "private" ? "only-you" : "everyone");

/**
 * A ?config= that can't be loaded for this user: missing, someone else's private config
 * (the API says 404 for both, deliberately), or a malformed id (400). The app falls back
 * to the default and explains, instead of showing a broken map.
 */
export const isUnavailableLink = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.status === 400);
