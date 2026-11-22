import { STATUS_CODES } from "node:http";
import { formatPath } from "@configurable-map/config-schema";
import type { FastifyError, FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from "fastify-type-provider-zod";
import { PROBLEM_CONTENT_TYPE, ProblemError, type Problem, type ProblemIssue } from "../errors.ts";

/**
 * Central error handling: every error response is RFC 7807 problem+json.
 *
 * | Source                                  | Status | Notes                                   |
 * |-----------------------------------------|--------|-----------------------------------------|
 * | Request fails its Zod route schema      | 400    | field-level `errors`                    |
 * | ProblemError thrown by a route/service  | its own| e.g. 403/404/409/422 from business rules |
 * | Fastify client errors (bad JSON, 415…)  | 4xx    | Fastify's message as `detail`           |
 * | Anything else, incl. response schema    | 500    | logged; generic message to the client   |
 *
 * 400 vs 422: 400 = the request doesn't match the endpoint's shape. 422 = it's
 * well-formed but violates domain rules (e.g. a configuration referencing an unknown
 * field, #8).
 */
export const registerErrorHandling = (app: FastifyInstance) => {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const context = error.validationContext ?? "request";
      const errors: ProblemIssue[] = error.validation.map((issue) => ({
        path: formatPath([context, ...parseInstancePath(issue.instancePath)]),
        message: issue.message ?? "Invalid value",
      }));
      return sendProblem(request, reply, {
        status: 400,
        title: "Invalid request",
        detail: "The request does not match the endpoint's schema.",
        errors,
      });
    }

    if (error instanceof ProblemError) {
      return sendProblem(request, reply, {
        type: error.type,
        status: error.status,
        title: error.title,
        detail: error.detail,
        errors: error.errors,
      });
    }

    const status = error.statusCode ?? 500;
    if (status >= 400 && status < 500 && !isResponseSerializationError(error)) {
      return sendProblem(request, reply, {
        status,
        title: STATUS_CODES[status] ?? "Client Error",
        detail: error.message,
      });
    }

    // Unexpected: log everything, reveal nothing (stack traces and SQL stay server-side).
    request.log.error({ err: error }, "Unhandled error");
    return sendProblem(request, reply, {
      status: 500,
      title: "Internal Server Error",
      detail: "An unexpected error occurred.",
    });
  });

  app.setNotFoundHandler((request, reply) =>
    sendProblem(request, reply, {
      status: 404,
      title: "Not Found",
      detail: `No route for ${request.method} ${request.url}`,
    }),
  );
};

const sendProblem = (
  request: FastifyRequest,
  reply: FastifyReply,
  problem: Omit<Problem, "type" | "instance"> & { type?: string },
) => {
  const body: Problem = {
    type: problem.type ?? "about:blank",
    title: problem.title,
    status: problem.status,
    ...(problem.detail !== undefined && { detail: problem.detail }),
    instance: request.url,
    ...(problem.errors !== undefined && { errors: problem.errors }),
  };
  return reply.status(problem.status).type(PROBLEM_CONTENT_TYPE).send(body);
};

/** "/symbolConfig/size/stops/1" → ["symbolConfig", "size", "stops", 1] */
const parseInstancePath = (instancePath: string): PropertyKey[] =>
  instancePath
    .split("/")
    .filter(Boolean)
    .map((segment) => (/^\d+$/.test(segment) ? Number(segment) : segment));
