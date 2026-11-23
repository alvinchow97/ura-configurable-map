import type { ProblemIssue } from "@configurable-map/config-schema";

// The problem schema itself is part of the shared HTTP contract (config-schema/src/api.ts).
export {
  problemIssueSchema,
  problemSchema,
  type Problem,
  type ProblemIssue,
} from "@configurable-map/config-schema";

export const PROBLEM_CONTENT_TYPE = "application/problem+json";

type ProblemInit = {
  status: number;
  title: string;
  detail?: string;
  errors?: ProblemIssue[];
  type?: string;
};

/**
 * Throw from services and routes to return a specific problem response. Anything else
 * that is thrown becomes a generic 500 (details are logged, never sent to the client).
 * Extension: give recurring problems their own `type` URI (e.g. /problems/duplicate-name)
 * so clients can branch on type instead of status.
 */
export class ProblemError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string | undefined;
  readonly errors: ProblemIssue[] | undefined;
  readonly type: string;

  constructor(init: ProblemInit) {
    super(init.detail ?? init.title);
    this.name = "ProblemError";
    this.status = init.status;
    this.title = init.title;
    this.detail = init.detail;
    this.errors = init.errors;
    this.type = init.type ?? "about:blank";
  }
}

export const notFound = (detail: string) =>
  new ProblemError({ status: 404, title: "Not Found", detail });

export const forbidden = (detail: string) =>
  new ProblemError({ status: 403, title: "Forbidden", detail });

export const unauthorized = (detail: string) =>
  new ProblemError({ status: 401, title: "Unauthorized", detail });
