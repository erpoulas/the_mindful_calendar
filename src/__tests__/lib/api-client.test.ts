import { describe, expect, it, vi } from "vitest";
import { ApiClient, ApiRequestError } from "@/lib/api-client";
import { toStoredJson } from "@/lib/stored-json";

function fakeFetch(status: number, body: unknown) {
  return vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }),
  );
}

describe("ApiClient", () => {
  it("GETs with the query string, skipping empty values, and answers with the JSON", async () => {
    const send = fakeFetch(200, [{ id: "e1" }]);

    const events = await new ApiClient(send).get("/api/events", { start: "2026-12-07", journalId: undefined });

    expect(events).toEqual([{ id: "e1" }]);
    expect(send).toHaveBeenCalledWith("/api/events?start=2026-12-07", expect.objectContaining({ method: "GET" }));
  });

  it("turns the dates an endpoint sent back into dates", async () => {
    const send = vi.fn(async () => new Response(toStoredJson([{ startAt: new Date("2026-12-10T09:00:00Z") }])));

    const events = await new ApiClient(send).get<{ startAt: Date }[]>("/api/events");

    expect(events[0].startAt).toEqual(new Date("2026-12-10T09:00:00Z"));
  });

  it("sends a body as JSON", async () => {
    const send = fakeFetch(200, { id: "i1", text: "Milk" });

    await new ApiClient(send).post("/api/items", { text: "Milk" });

    const [, init] = send.mock.calls[0];
    expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ text: "Milk" }) });
    expect(new Headers(init?.headers).get("Content-Type")).toBe("application/json");
  });

  it("has PUT, PATCH and DELETE too", async () => {
    const send = fakeFetch(200, null);
    const api = new ApiClient(send);

    await api.put("/api/items/today", { text: "Eggs" });
    await api.patch("/api/items/i1", { text: "Eggs" });
    await api.delete("/api/items/i1");

    expect(send.mock.calls.map(([url, init]) => `${init?.method} ${url}`)).toEqual([
      "PUT /api/items/today",
      "PATCH /api/items/i1",
      "DELETE /api/items/i1",
    ]);
  });

  it("throws an ApiRequestError with the server's message and field problems when it says no", async () => {
    const send = fakeFetch(400, { error: "Check the highlighted fields", fieldErrors: { text: ["Item text is required"] } });

    const failure = await new ApiClient(send).post("/api/items", { text: "" }).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(ApiRequestError);
    expect(failure).toMatchObject({
      status: 400,
      message: "Check the highlighted fields",
      fieldErrors: { text: ["Item text is required"] },
    });
  });

  it("still throws a readable error when the answer isn't JSON", async () => {
    const send = vi.fn(async () => new Response("<html>Bad gateway</html>", { status: 502 }));

    const failure = await new ApiClient(send).get("/api/events").catch((error: unknown) => error);

    expect(failure).toMatchObject({ status: 502, message: "Something went wrong", fieldErrors: {} });
  });
});

describe("ApiRequestError", () => {
  it("is worth retrying only when the server broke, not when the request was wrong", () => {
    expect(new ApiRequestError(500, "x").isWorthRetrying).toBe(true);
    expect(new ApiRequestError(503, "x").isWorthRetrying).toBe(true);
    expect(new ApiRequestError(400, "x").isWorthRetrying).toBe(false);
    expect(new ApiRequestError(401, "x").isWorthRetrying).toBe(false);
    expect(new ApiRequestError(404, "x").isWorthRetrying).toBe(false);
  });
});
