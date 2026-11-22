import { z } from "zod";

/**
 * RFC 7807 "Problem Details" (application/problem+json): the single error format of the API.
 * `errors` is our extension member for field-level issues. It uses the same
 * { path, message } shape as @configurable-map/config-schema's validators, so the web app
 * can show server errors next to the right form field.
 */
export const problemIssueSchema = z.object({
  path: z.string().describe('Location of the problem, e.g. "body.symbolConfig.size.field"'),
  message: z.string(),
});

export const problemSchema = z
  .object({
    type: z.string().describe('URI identifying the problem type ("about:blank" = see title)'),
    title: z.string().describe("Short, human-readable summary of the problem type"),
    status: z.number().int().describe("HTTP status code"),
    detail: z.string().optional().describe("Explanation specific to this occurrence"),
    instance: z.string().optional().describe("Request path that produced the problem"),
    errors: z.array(problemIssueSchema).optional(),
  })
  .meta({ id: "Problem" });

export type Problem = z.infer<typeof problemSchema>;
export type ProblemIssue = z.infer<typeof problemIssueSchema>;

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

export const unauthorized = (detail: string) =>
  new ProblemError({ status: 401, title: "Unauthorized", detail });
