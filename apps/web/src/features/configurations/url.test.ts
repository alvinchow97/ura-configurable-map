import { describe, expect, it } from "vitest";
import { readConfigParam, withConfigParam } from "./url.ts";

describe("readConfigParam", () => {
  it.each([
    ["?config=abc", "abc"],
    ["?x=1&config=abc", "abc"],
    ["?config=%20abc%20", "abc"],
    ["", null],
    ["?config=", null],
    ["?config=%20%20", null],
  ])("%j → %j", (search, expected) => {
    expect(readConfigParam(search)).toBe(expected);
  });
});

describe("withConfigParam", () => {
  it("sets the param and keeps other params and the hash", () => {
    expect(withConfigParam("http://localhost:5173/?x=1#map", "abc")).toBe(
      "http://localhost:5173/?x=1&config=abc#map",
    );
  });

  it("replaces an existing value", () => {
    expect(withConfigParam("http://localhost:5173/?config=old", "new")).toBe(
      "http://localhost:5173/?config=new",
    );
  });

  it("removes the param for null (the default configuration)", () => {
    expect(withConfigParam("http://localhost:5173/?config=abc&x=1", null)).toBe(
      "http://localhost:5173/?x=1",
    );
  });
});
