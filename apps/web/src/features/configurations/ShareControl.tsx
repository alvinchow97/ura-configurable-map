import type { ConfigurationResponse } from "@configurable-map/config-schema";
import { useEffect, useState } from "react";
import { shareability, shareUrlFor } from "./share.ts";

type Props = {
  configuration: ConfigurationResponse | undefined;
  /** Injectable for tests. Defaults to the async clipboard API. */
  writeText?: (text: string) => Promise<void>;
  /** Injectable for tests. Defaults to the current page URL. */
  pageHref?: string;
};

type CopyState = "idle" | "copied" | "failed";

/**
 * "Copy link" (#16): copies the app URL with ?config=<id>. Enabled for configurations others
 * can open (standard and published ones). For a private config it's disabled and explains
 * why. Publish first (#15). If the clipboard is unavailable (e.g. not a secure context),
 * the link is shown so it can be copied by hand.
 */
export const ShareControl = ({
  configuration,
  writeText = (text) => navigator.clipboard.writeText(text),
  pageHref = typeof window === "undefined" ? "" : window.location.href,
}: Props) => {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  if (!configuration) return null;
  const url = shareUrlFor(pageHref, configuration);
  const isPrivate = shareability(configuration) === "only-you";

  return (
    <span className="share">
      <button
        type="button"
        className="toolbar-button"
        disabled={isPrivate}
        title={
          isPrivate ? "Publish it first: only you can open links to a private configuration." : url
        }
        onClick={async () => {
          try {
            await writeText(url);
            setState("copied");
          } catch {
            setState("failed");
          }
        }}
      >
        Copy link
      </button>
      <span role="status" aria-live="polite" className="share__status">
        {state === "copied" && "Link copied"}
      </span>
      {state === "failed" && (
        <input
          className="share__fallback"
          aria-label="Share link"
          readOnly
          value={url}
          onFocus={(event) => event.target.select()}
        />
      )}
    </span>
  );
};
