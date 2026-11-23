import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./client.ts";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown, status = 200, contentType = "application/json") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": contentType } });

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return { url: String(url), headers: new Headers(init?.headers), init };
};

describe("api client", () => {
  it("GETs the default configuration from the same origin", async () => {
    fetchMock.mockResolvedValue(json({ id: "1", name: "Standard view" }));
    await expect(api.getDefaultConfiguration("landscape-trees")).resolves.toEqual({
      id: "1",
      name: "Standard view",
    });
    expect(lastCall().url).toBe("/api/datasets/landscape-trees/configurations/default");
    expect(lastCall().headers.has("x-user-id")).toBe(false);
  });

  it("lists the demo users", async () => {
    fetchMock.mockResolvedValue(json({ items: [{ id: "u-1", displayName: "Alice" }] }));
    await expect(api.listUsers()).resolves.toEqual({
      items: [{ id: "u-1", displayName: "Alice" }],
    });
    expect(lastCall().url).toBe("/api/users");
  });

  it("sends X-User-Id when a user is given, and encodes path and query parts", async () => {
    fetchMock.mockResolvedValue(json({ items: [] }));
    await api.listConfigurations("a/b", "mine", { userId: "u-1" });
    expect(lastCall().url).toBe("/api/datasets/a%2Fb/configurations?scope=mine");
    expect(lastCall().headers.get("x-user-id")).toBe("u-1");
  });

  it("POSTs to publish, as the given user", async () => {
    fetchMock.mockResolvedValue(json({ id: "c1", visibility: "published" }));
    await api.publishConfiguration("c1", { userId: "u-1" });
    const { url, init, headers } = lastCall();
    expect(url).toBe("/api/configurations/c1/publish");
    expect(init?.method).toBe("POST");
    expect(headers.get("x-user-id")).toBe("u-1");
    expect(headers.has("content-type")).toBe(false); // no body
  });

  it("POSTs JSON when creating", async () => {
    fetchMock.mockResolvedValue(json({ id: "new" }, 201));
    const input = {
      name: "Mine",
      body: { symbolConfig: {}, tableConfig: { columns: ["Height"] } },
    };
    await api.createConfiguration("landscape-trees", input, { userId: "u-1" });
    const { init, headers } = lastCall();
    expect(init?.method).toBe("POST");
    expect(headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(String(init?.body))).toEqual(input);
  });

  it("turns an RFC 7807 problem into an ApiError with its field errors", async () => {
    fetchMock.mockResolvedValue(
      json(
        {
          type: "about:blank",
          title: "Invalid configuration",
          status: 422,
          detail: "The configuration doesn't match the dataset's fields.",
          errors: [{ path: "body.body.tableConfig.columns[0]", message: "Unknown field 'Nope'" }],
        },
        422,
        "application/problem+json; charset=utf-8",
      ),
    );
    const error = await api.getConfiguration("x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      title: "Invalid configuration",
      detail: "The configuration doesn't match the dataset's fields.",
      errors: [{ path: "body.body.tableConfig.columns[0]", message: "Unknown field 'Nope'" }],
      isClientError: true,
    });
  });

  it("handles non-problem HTTP errors", async () => {
    fetchMock.mockResolvedValue(new Response("nope", { status: 418, statusText: "I'm a teapot" }));
    const error = (await api.getConfiguration("x").catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ status: 418, title: "I'm a teapot", errors: [] });
    expect(error.detail).toBe("The API responded with HTTP 418.");
  });

  it.each([502, 503, 504])("explains a gateway %i as the API being unavailable", async (status) => {
    fetchMock.mockResolvedValue(new Response("<html>Bad Gateway</html>", { status }));
    const error = (await api.getConfiguration("x").catch((e: unknown) => e)) as ApiError;
    expect(error).toMatchObject({ status, title: "API unavailable" });
    expect(error.detail).toMatch(/unavailable .*Is it running\?/);
    expect(error.isClientError).toBe(false);
  });

  it("reports an unreachable API as a network error (status 0)", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const error = (await api.getConfiguration("x").catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, title: "Network error" });
    expect(error.detail).toMatch(/Is it running/);
  });

  it("lets aborts propagate untouched (TanStack Query cancels stale requests)", async () => {
    const abort = new DOMException("aborted", "AbortError");
    fetchMock.mockRejectedValue(abort);
    await expect(api.getConfiguration("x")).rejects.toBe(abort);
  });
});
