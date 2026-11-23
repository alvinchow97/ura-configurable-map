import type {
  ConfigurationListResponse,
  ConfigurationResponse,
  CreateConfigurationRequest,
  ListScope,
  Problem,
  ProblemIssue,
  UserListResponse,
} from "@configurable-map/config-schema";

/**
 * Typed client for the Configuration API. The types come from the shared contract
 * (@configurable-map/config-schema), imported type-only so no Zod ships to the browser.
 * Trade-off: responses are trusted, not validated at runtime. The API validates its own
 * output against the same schemas before sending it.
 *
 * In dev, requests go to the same origin and Vite proxies /api to the API (vite.config.ts),
 * so no CORS setup is needed. Set VITE_API_BASE_URL when the API is on another origin.
 */
const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

/**
 * Every failed request becomes an ApiError: an RFC 7807 problem from the API, a
 * non-problem HTTP error, or a network failure (status 0).
 */
export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string | undefined;
  readonly errors: ProblemIssue[];

  constructor(problem: Pick<Problem, "status" | "title" | "detail" | "errors">) {
    super(problem.detail ?? problem.title);
    this.name = "ApiError";
    this.status = problem.status;
    this.title = problem.title;
    this.detail = problem.detail;
    this.errors = problem.errors ?? [];
  }

  /** 4xx: retrying the same request won't help. */
  get isClientError() {
    return this.status >= 400 && this.status < 500;
  }
}

export type RequestOptions = {
  /** Stub identity (#14): sent as X-User-Id. Omit for anonymous. */
  userId?: string | null;
  signal?: AbortSignal;
};

const request = async <T>(path: string, init: RequestInit & RequestOptions = {}): Promise<T> => {
  const { userId, ...fetchInit } = init;
  const headers = new Headers(fetchInit.headers);
  headers.set("accept", "application/json, application/problem+json");
  if (userId) headers.set("x-user-id", userId);
  if (fetchInit.body !== undefined) headers.set("content-type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...fetchInit, headers });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError({
      status: 0,
      title: "Network error",
      detail: "Couldn't reach the configuration API. Is it running?",
    });
  }

  if (response.ok) return (await response.json()) as T;
  throw await toApiError(response);
};

const toApiError = async (response: Response): Promise<ApiError> => {
  if (response.headers.get("content-type")?.includes("application/problem+json")) {
    try {
      return new ApiError((await response.json()) as Problem);
    } catch {
      // A malformed problem body: fall through to the generic error.
    }
  }
  // 502/503/504 come from a proxy or gateway in front of the API (in dev, the Vite proxy
  // when the API isn't running), so say that rather than echoing a bare status code.
  if (response.status >= 502 && response.status <= 504) {
    return new ApiError({
      status: response.status,
      title: "API unavailable",
      detail: `The configuration API is unavailable (HTTP ${response.status}). Is it running?`,
    });
  }
  return new ApiError({
    status: response.status,
    title: response.statusText || "Request failed",
    detail: `The API responded with HTTP ${response.status}.`,
  });
};

const enc = encodeURIComponent;

export const api = {
  /** Demo users for the "Viewing as" switcher (stub identity, #14). */
  listUsers: (options?: RequestOptions) => request<UserListResponse>("/api/users", options),

  getDefaultConfiguration: (datasetId: string, options?: RequestOptions) =>
    request<ConfigurationResponse>(
      `/api/datasets/${enc(datasetId)}/configurations/default`,
      options,
    ),

  getConfiguration: (id: string, options?: RequestOptions) =>
    request<ConfigurationResponse>(`/api/configurations/${enc(id)}`, options),

  listConfigurations: (datasetId: string, scope: ListScope = "all", options?: RequestOptions) =>
    request<ConfigurationListResponse>(
      `/api/datasets/${enc(datasetId)}/configurations?scope=${enc(scope)}`,
      options,
    ),

  publishConfiguration: (id: string, options?: RequestOptions) =>
    request<ConfigurationResponse>(`/api/configurations/${enc(id)}/publish`, {
      ...options,
      method: "POST",
    }),

  createConfiguration: (
    datasetId: string,
    input: CreateConfigurationRequest,
    options?: RequestOptions,
  ) =>
    request<ConfigurationResponse>(`/api/datasets/${enc(datasetId)}/configurations`, {
      ...options,
      method: "POST",
      body: JSON.stringify(input),
    }),
};
