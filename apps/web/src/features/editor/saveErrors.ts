import { ApiError } from "../../api/client.ts";

export type SaveFormErrors = {
  name?: string;
  description?: string;
  /** Problems that aren't about a form field (identity, network, the config itself). */
  general: string[];
};

/**
 * Maps a failed save onto the dialog. The API reports field problems with
 * request-relative paths (#8): `body.name` and `body.description` belong to the form, and
 * `body.body.*` is the configuration itself. The editor validates that first, so it
 * normally can't happen, but it's surfaced (not swallowed) if the server disagrees.
 */
export const toSaveFormErrors = (error: unknown): SaveFormErrors => {
  if (!(error instanceof ApiError)) {
    return { general: ["Something went wrong while saving. Please try again."] };
  }
  if (error.status === 401) {
    return { general: ["Choose a user before saving: saved configurations belong to a user."] };
  }

  const result: SaveFormErrors = { general: [] };
  for (const issue of error.errors) {
    if (issue.path === "body.name") result.name ??= issue.message;
    else if (issue.path === "body.description") result.description ??= issue.message;
    else {
      const where = issue.path.replace(/^body\.body\.?/, "") || "configuration";
      result.general.push(`${where}: ${issue.message}`);
    }
  }
  // 409 is a duplicate name: say it in words next to the name field.
  if (error.status === 409) result.name = error.detail ?? "You already use this name.";
  if (!result.name && !result.description && result.general.length === 0) {
    result.general.push(error.detail ?? error.title);
  }
  return result;
};
