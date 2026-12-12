// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/post-its/route";
import { createPostIt } from "@/lib/post-its";
import { storedPostIts } from "@/lib/stored-reads";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/stored-reads", () => ({ storedPostIts: vi.fn(async () => [{ id: "p1", text: "Buy stamps" }]) }));
vi.mock("@/lib/post-its", () => ({ createPostIt: vi.fn(async () => ({ id: "p2" })) }));

const NEW_ID = "1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d";
const noParams = { params: Promise.resolve({}) };
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/post-its", { method: "POST", body: JSON.stringify(body) }) as unknown as NextRequest, noParams);

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/post-its", () => {
  it("answers with the user's post-its", async () => {
    const response = await GET(new Request("http://localhost/api/post-its") as unknown as NextRequest, noParams);

    expect(await response.json()).toEqual([{ id: "p1", text: "Buy stamps" }]);
    expect(storedPostIts).toHaveBeenCalledWith("user-1");
  });
});

describe("POST /api/post-its", () => {
  it("adds one with the browser's id, and forgets the post-its and the lists that mirror them", async () => {
    expect((await post({ id: NEW_ID, text: " Buy stamps " })).status).toBe(200);

    expect(createPostIt).toHaveBeenCalledWith({}, { userId: "user-1", id: NEW_ID, text: "Buy stamps" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["postIts", "quickLists"]);
  });

  it("turns down blank text", async () => {
    expect((await post({ text: " " })).status).toBe(400);
    expect(createPostIt).not.toHaveBeenCalled();
  });
});
