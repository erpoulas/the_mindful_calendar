// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/quick-lists/route";
import { createQuickList } from "@/lib/quick-lists";
import { storedQuickListsWithItems } from "@/lib/stored-reads";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/stored-reads", () => ({ storedQuickListsWithItems: vi.fn(async () => [{ id: "l1", items: [] }]) }));
vi.mock("@/lib/quick-lists", () => ({ createQuickList: vi.fn(async () => ({ id: "l2", name: "Packing" })) }));

const NEW_ID = "1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d";
const noParams = { params: Promise.resolve({}) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/quick-lists", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/quick-lists", () => {
  it("answers with every list and its items", async () => {
    const response = await GET(request("GET"), noParams);

    expect(await response.json()).toEqual([{ id: "l1", items: [] }]);
    expect(storedQuickListsWithItems).toHaveBeenCalledWith("user-1");
  });
});

describe("POST /api/quick-lists", () => {
  it("makes a list with the browser's id and forgets the stored lists", async () => {
    const response = await POST(request("POST", { id: NEW_ID, name: " Packing " }), noParams);

    expect(await response.json()).toEqual({ id: "l2", name: "Packing" });
    expect(createQuickList).toHaveBeenCalledWith({}, { userId: "user-1", id: NEW_ID, name: "Packing" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["quickLists"]);
  });

  it("turns down a blank name", async () => {
    expect((await POST(request("POST", { name: " " }), noParams)).status).toBe(400);
  });
});
