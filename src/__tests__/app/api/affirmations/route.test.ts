// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/affirmations/route";
import { addAffirmation } from "@/lib/affirmations";
import { readAffirmationsBoard } from "@/lib/affirmations-board";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/affirmations", () => ({ addAffirmation: vi.fn(async () => ({ id: "a2", text: "I am enough" })) }));
vi.mock("@/lib/affirmations-board", () => ({
  readAffirmationsBoard: vi.fn(async () => ({ items: [{ id: "a1", text: "I can" }], pinned: null, timeZone: "UTC", userId: "user-1" })),
}));

const NEW_ID = "0b8f6e2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b";
const noParams = { params: Promise.resolve({}) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/affirmations", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/affirmations", () => {
  it("answers with the list, what's pinned, and what today's pick is worked out from", async () => {
    const response = await GET(request("GET"), noParams);

    expect(await response.json()).toEqual({ items: [{ id: "a1", text: "I can" }], pinned: null, timeZone: "UTC", userId: "user-1" });
    expect(readAffirmationsBoard).toHaveBeenCalledWith("user-1");
  });
});

describe("POST /api/affirmations", () => {
  it("adds one with the browser's id and forgets the stored list", async () => {
    const response = await POST(request("POST", { id: NEW_ID, text: " I am enough " }), noParams);

    expect(await response.json()).toEqual({ id: "a2", text: "I am enough" });
    expect(addAffirmation).toHaveBeenCalledWith({}, { userId: "user-1", id: NEW_ID, text: "I am enough" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["affirmations"]);
  });

  it("turns down a blank one", async () => {
    const response = await POST(request("POST", { text: "  " }), noParams);

    expect(response.status).toBe(400);
    expect(addAffirmation).not.toHaveBeenCalled();
  });
});
