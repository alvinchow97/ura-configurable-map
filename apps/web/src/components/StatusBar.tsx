import type { ConfigurationResponse } from "@configurable-map/config-schema";
import type { ReactNode } from "react";
import { ApiError } from "../api/client.ts";

type Props = {
  /** Controls shown next to the title, e.g. the configuration picker. */
  children?: ReactNode;
  /** Controls at the right end, e.g. the user switcher. */
  trailing?: ReactNode;
  configuration: ConfigurationResponse | undefined;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
};

/**
 * App header: title, controls, and the applied configuration's status. When loading
 * fails, the map still works: it shows the dataset with the default symbol and all
 * columns, or keeps the configuration that was applied before.
 */
export const StatusBar = ({
  children,
  trailing,
  configuration,
  isLoading,
  error,
  onRetry,
}: Props) => (
  <header className="status-bar">
    <h1 className="status-bar__title">Configurable Trees</h1>
    {children}
    <div className="status-bar__state" role="status" aria-live="polite">
      {isLoading && <span className="status-bar__muted">Loading configuration…</span>}
      {!isLoading && !error && configuration?.description && (
        <span className="status-bar__muted" title={configuration.description}>
          {configuration.description}
        </span>
      )}
      {!isLoading && error && (
        <span className="status-bar__error" role="alert" title={detailOf(error)}>
          Couldn&apos;t load the configuration: {summaryOf(error)}
          <button type="button" onClick={onRetry}>
            Retry
          </button>
        </span>
      )}
    </div>
    {trailing}
  </header>
);

// Short summary inline (e.g. "API unavailable"); the full detail on hover.
const summaryOf = (error: Error) => (error instanceof ApiError ? error.title : error.message);
const detailOf = (error: Error) =>
  error instanceof ApiError ? (error.detail ?? error.title) : error.message;
