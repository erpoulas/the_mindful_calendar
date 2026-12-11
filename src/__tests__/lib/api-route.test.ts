// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { ApiError, apiRoute, orNotFound } from "@/lib/api-route";
import { findCurrentUserId } from "@/lib/auth";
import { fromStoredJson } from "@/lib/stored-json";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));

const signedIn = vi.mocked(findCurrentUserId);
const forget = vi.mocked(forgetStoredFromRoute);

const ItemSchema = z.object({ text: z.string().trim().min(1, "Item text is required") });

function request(method: string, url: string, body?: string) {
  return new Request(`http://localhost${url}`, { method, body }) as unknown as NextRequest;
}
const noParams = { params: Promise.resolve({}) };

afterEach(() => {
  vi.clearAllMocks();
});

describe("apiRoute", () => {
  it("hands the signed-in user and the checked JSON body to the handler, and answers with its result", async () => {
    const handle = vi.fn(async ({ input }: { input: { text: string } }) => ({ id: "item-1", ...input }));
    const POST = apiRoute({ input: ItemSchema, handle });

    const response = await POST(request("POST", "/api/items", JSON.stringify({ text: "  Milk " })), noParams);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: "item-1", text: "Milk" });
    expect(handle).toHaveBeenCalledWith({ userId: "user-1", input: { text: "Milk" } });
  });

  it("sends dates so the browser gets them back as dates (see stored-json.ts)", async () => {
    const GET = apiRoute({ handle: async () => ({ startAt: new Date("2026-12-10T09:00:00Z") }) });

    const response = await GET(request("GET", "/api/events"), noParams);

    expect(fromStoredJson(await response.text())).toEqual({ startAt: new Date("2026-12-10T09:00:00Z") });
    expect(response.headers.get("Content-Type")).toContain("application/json");
  });

  it("reads a GET's input from the query string", async () => {
    const handle = vi.fn(async () => []);
    const GET = apiRoute({ input: z.object({ start: z.string() }), handle });

    await GET(request("GET", "/api/events?start=2026-12-07"), noParams);

    expect(handle).toHaveBeenCalledWith({ userId: "user-1", input: { start: "2026-12-07" } });
  });

  it("adds the address's own parts, like an [id] folder, to the input", async () => {
    const handle = vi.fn(async () => null);
    const PATCH = apiRoute({ input: ItemSchema.extend({ itemId: z.string() }), handle });

    await PATCH(request("PATCH", "/api/items/item-7", JSON.stringify({ text: "Eggs" })), {
      params: Promise.resolve({ itemId: "item-7" }),
    });

    expect(handle).toHaveBeenCalledWith({ userId: "user-1", input: { text: "Eggs", itemId: "item-7" } });
  });

  it("works without an input schema, for requests that send nothing", async () => {
    const GET = apiRoute({ handle: async ({ userId }) => ({ userId }) });

    const response = await GET(request("GET", "/api/me"), noParams);

    expect(await response.json()).toEqual({ userId: "user-1" });
  });

  it("answers 401 without running the handler when nobody is signed in", async () => {
    signedIn.mockResolvedValueOnce(null);
    const handle = vi.fn();

    const response = await apiRoute({ handle })(request("GET", "/api/me"), noParams);

    expect(response.status).toBe(401);
    expect(handle).not.toHaveBeenCalled();
  });

  it("answers 400 with each field's problem when the input doesn't pass the schema", async () => {
    const handle = vi.fn();
    const POST = apiRoute({ input: ItemSchema, handle });

    const response = await POST(request("POST", "/api/items", JSON.stringify({ text: " " })), noParams);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Check the highlighted fields",
      fieldErrors: { text: ["Item text is required"] },
    });
    expect(handle).not.toHaveBeenCalled();
  });

  it("answers 400 when the body isn't JSON", async () => {
    const response = await apiRoute({ input: ItemSchema, handle: vi.fn() })(
      request("POST", "/api/items", "not json"),
      noParams,
    );

    expect(response.status).toBe(400);
  });

  it("answers with an ApiError's status and message", async () => {
    const DELETE = apiRoute({
      handle: async () => {
        throw ApiError.notFound("That list");
      },
    });

    const response = await DELETE(request("DELETE", "/api/lists/x"), noParams);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "That list wasn't found" });
  });

  it("answers 500 without the details when something unexpected breaks, and logs it", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const GET = apiRoute({
      handle: async () => {
        throw new Error("database password is wrong");
      },
    });

    const response = await GET(request("GET", "/api/me"), noParams);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Something went wrong" });
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("forgets the stored copies of the areas it changes, after a save that worked", async () => {
    const POST = apiRoute({ input: ItemSchema, forgets: ["quickLists", "postIts"], handle: async () => null });

    await POST(request("POST", "/api/items", JSON.stringify({ text: "Milk" })), noParams);

    expect(forget).toHaveBeenCalledWith("user-1", ["quickLists", "postIts"]);
  });

  it("keeps the stored copies when the save failed", async () => {
    const POST = apiRoute({
      forgets: ["quickLists"],
      handle: async () => {
        throw ApiError.notFound("That list");
      },
    });

    await POST(request("POST", "/api/items", "{}"), noParams);

    expect(forget).not.toHaveBeenCalled();
  });
});

describe("orNotFound", () => {
  it("passes a found value through", () => {
    expect(orNotFound({ id: "list-1" }, "That list")).toEqual({ id: "list-1" });
  });

  it("throws a 404 ApiError when a src/lib function found nothing", () => {
    expect(() => orNotFound(null, "That list")).toThrow(ApiError.notFound("That list"));
    expect(() => orNotFound(null, "That list")).toThrow(expect.objectContaining({ status: 404 }));
  });
});
