import type { ConfigurationResponse } from "@configurable-map/config-schema";
import { ApiError } from "../api/client.ts";

type Props = {
  configuration: ConfigurationResponse | undefined;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
};

/**
 * Header showing which configuration is applied, or why none is. When loading fails,
 * the map still works: it shows the dataset with the default symbol and all columns.
 * #10 adds the configuration picker here.
 */
export const StatusBar = ({ configuration, isLoading, error, onRetry }: Props) => (
  <header className="status-bar">
    <h1 className="status-bar__title">Configurable Trees</h1>
    <div className="status-bar__state" role="status" aria-live="polite">
      {isLoading && <span className="status-bar__muted">Loading configuration…</span>}
      {!isLoading && configuration && (
        <span>
          Configuration: <strong>{configuration.name}</strong>
          {configuration.isDefault && <span className="badge">default</span>}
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
  </header>
);

// Short summary inline (e.g. "API unavailable"); the full detail on hover.
const summaryOf = (error: Error) => (error instanceof ApiError ? error.title : error.message);
const detailOf = (error: Error) =>
  error instanceof ApiError ? (error.detail ?? error.title) : error.message;
