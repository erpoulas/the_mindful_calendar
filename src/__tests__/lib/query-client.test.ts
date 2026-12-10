import { describe, expect, it } from "vitest";
import { ApiRequestError } from "@/lib/api-client";
import { makeQueryClient, shouldRetry } from "@/lib/query-client";

describe("shouldRetry", () => {
  it("tries a dropped connection or a server failure up to 3 times", () => {
    const dropped = new TypeError("Failed to fetch");

    expect(shouldRetry(0, dropped)).toBe(true);
    expect(shouldRetry(2, dropped)).toBe(true);
    expect(shouldRetry(3, dropped)).toBe(false);
    expect(shouldRetry(1, new ApiRequestError(500, "x"))).toBe(true);
  });

  it("never retries a request the server turned down, since it would fail the same way", () => {
    expect(shouldRetry(0, new ApiRequestError(400, "x"))).toBe(false);
    expect(shouldRetry(0, new ApiRequestError(401, "x"))).toBe(false);
    expect(shouldRetry(0, new ApiRequestError(404, "x"))).toBe(false);
  });
});

describe("makeQueryClient", () => {
  it("uses the retry rule for loads and saves, and keeps loaded data fresh for a minute", () => {
    const { queries, mutations } = makeQueryClient().getDefaultOptions();

    expect(queries?.retry).toBe(shouldRetry);
    expect(mutations?.retry).toBe(shouldRetry);
    expect(queries?.staleTime).toBe(60_000);
  });

  it("makes a separate store each time, so one person's data never leaks into another's", () => {
    expect(makeQueryClient()).not.toBe(makeQueryClient());
  });
});
