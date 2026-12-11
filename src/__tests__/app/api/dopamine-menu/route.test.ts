// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/dopamine-menu/route";
import { addDopamineMenuItem } from "@/lib/dopamine-menu";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/dopamine-menu-board", () => ({ readDopamineMenu: vi.fn(async () => ({ items: [], pickId: null })) }));
vi.mock("@/lib/dopamine-menu", () => ({ addDopamineMenuItem: vi.fn(async () => ({ id: "d1", text: "Dance" })) }));

const NEW_ID = "3c4d5e6f-7a8b-4c9d-8e1f-3a4b5c6d7e8f";
const noParams = { params: Promise.resolve({}) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/dopamine-menu", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/dopamine-menu", () => {
  it("answers with the menu and a suggestion", async () => {
    expect(await (await GET(request("GET"), noParams)).json()).toEqual({ items: [], pickId: null });
  });
});

describe("POST /api/dopamine-menu", () => {
  it("adds an item under its course with the browser's id, and forgets the stored menu", async () => {
    const response = await POST(request("POST", { id: NEW_ID, text: " Dance ", course: "APPETIZER" }), noParams);

    expect(response.status).toBe(200);
    expect(addDopamineMenuItem).toHaveBeenCalledWith({}, { userId: "user-1", id: NEW_ID, text: "Dance", course: "APPETIZER" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["dopamineMenu"]);
  });

  it("turns down blank text or an unknown course", async () => {
    expect((await POST(request("POST", { text: "" }), noParams)).status).toBe(400);
    expect((await POST(request("POST", { text: "Dance", course: "SNACK" }), noParams)).status).toBe(400);
  });
});
