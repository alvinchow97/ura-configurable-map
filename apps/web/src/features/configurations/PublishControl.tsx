import type { ConfigurationResponse } from "@configurable-map/config-schema";
import { ApiError } from "../../api/client.ts";

type Props = {
  configuration: ConfigurationResponse | undefined;
  currentUserId: string | null;
  onPublish: (id: string) => void;
  isPublishing: boolean;
  error: Error | null;
  /** Asks before publishing (injectable for tests). Defaults to window.confirm. */
  confirm?: (message: string) => boolean;
};

/**
 * Sharing (#15): the owner of the active private configuration can publish it, and
 * everyone can then see and use it. Publishing is one-way, so it asks first. Shows a
 * "published" badge once shared. #16 adds "Copy link" next to it.
 */
export const PublishControl = ({
  configuration,
  currentUserId,
  onPublish,
  isPublishing,
  error,
  confirm = (message) => window.confirm(message),
}: Props) => {
  if (!configuration) return null;

  if (configuration.visibility === "published") {
    const owner =
      configuration.owner?.id === currentUserId ? "you" : configuration.owner?.displayName;
    const when = configuration.publishedAt
      ? new Date(configuration.publishedAt).toLocaleString()
      : "";
    return (
      <span
        className="badge badge--shared"
        title={`Published by ${owner}${when ? ` on ${when}` : ""}`}
      >
        published
      </span>
    );
  }

  const isOwnPrivate =
    configuration.visibility === "private" &&
    currentUserId !== null &&
    configuration.owner?.id === currentUserId;
  if (!isOwnPrivate) return null;

  return (
    <span className="publish">
      <span className="badge">private</span>
      <button
        type="button"
        className="toolbar-button"
        disabled={isPublishing}
        onClick={() => {
          const ok = confirm(
            `Publish “${configuration.name}”?\n\nEveryone will be able to see and use it. Publishing can't be undone.`,
          );
          if (ok) onPublish(configuration.id);
        }}
      >
        {isPublishing ? "Publishing…" : "Publish…"}
      </button>
      {error && (
        <span className="field-error" role="alert">
          {error instanceof ApiError ? (error.detail ?? error.title) : "Couldn't publish."}
        </span>
      )}
    </span>
  );
};
