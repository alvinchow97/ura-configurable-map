import { describe, expect, it } from "vitest";
import { ApiError } from "../../api/client.ts";
import { toSaveFormErrors } from "./saveErrors.ts";

describe("toSaveFormErrors", () => {
  it("puts a 409 next to the name, in the server's words", () => {
    const error = new ApiError({
      status: 409,
      title: "Conflict",
      detail: "You already have a configuration named 'Mine' for this dataset.",
      errors: [{ path: "body.name", message: "Name already in use" }],
    });
    expect(toSaveFormErrors(error)).toEqual({
      name: "You already have a configuration named 'Mine' for this dataset.",
      general: [],
    });
  });

  it("maps 400 field paths onto the form fields", () => {
    const error = new ApiError({
      status: 400,
      title: "Invalid request",
      errors: [
        { path: "body.name", message: "Name is required" },
        { path: "body.description", message: "Description must be at most 500 characters" },
      ],
    });
    expect(toSaveFormErrors(error)).toEqual({
      name: "Name is required",
      description: "Description must be at most 500 characters",
      general: [],
    });
  });

  it("surfaces 422 configuration problems as general errors with readable paths", () => {
    const error = new ApiError({
      status: 422,
      title: "Invalid configuration",
      errors: [{ path: "body.body.symbolConfig.color.field", message: "Field 'X' is not numeric" }],
    });
    expect(toSaveFormErrors(error)).toEqual({
      general: ["symbolConfig.color.field: Field 'X' is not numeric"],
    });
  });

  it("explains a 401 as needing a user", () => {
    const error = new ApiError({ status: 401, title: "Unauthorized", detail: "needs X-User-Id" });
    expect(toSaveFormErrors(error).general[0]).toMatch(/Choose a user/);
  });

  it("falls back to the detail for errors without field issues (e.g. network)", () => {
    const error = new ApiError({
      status: 0,
      title: "Network error",
      detail: "Couldn't reach the API.",
    });
    expect(toSaveFormErrors(error)).toEqual({ general: ["Couldn't reach the API."] });
  });

  it("handles unexpected (non-API) errors", () => {
    expect(toSaveFormErrors(new Error("boom")).general).toHaveLength(1);
  });
});
