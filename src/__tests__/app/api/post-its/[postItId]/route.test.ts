// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/post-its/[postItId]/route";
import { deletePostIt, updatePostItText } from "@/lib/post-its";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/post-its", () => ({
  updatePostItText: vi.fn(async () => ({ id: "p1" })),
  deletePostIt: vi.fn(async () => ({ id: "p1" })),
}));

const forPostIt = { params: Promise.resolve({ postItId: "p1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/post-its/p1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/post-its/[postItId]", () => {
  it("rewords the post-it, and forgets the post-its and the lists that mirror them", async () => {
    expect((await PATCH(request("PATCH", { text: " Call mum " }), forPostIt)).status).toBe(200);

    expect(updatePostItText).toHaveBeenCalledWith({}, { userId: "user-1", postItId: "p1", text: "Call mum" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["postIts", "quickLists"]);
  });

  it("turns down blank text", async () => {
    expect((await PATCH(request("PATCH", { text: "" }), forPostIt)).status).toBe(400);
  });

  it("answers 404 for a post-it that isn't this user's", async () => {
    vi.mocked(updatePostItText).mockResolvedValueOnce(null);

    expect((await PATCH(request("PATCH", { text: "Call mum" }), forPostIt)).status).toBe(404);
  });
});

describe("DELETE /api/post-its/[postItId]", () => {
  it("deletes the post-it", async () => {
    expect((await DELETE(request("DELETE"), forPostIt)).status).toBe(200);

    expect(deletePostIt).toHaveBeenCalledWith({}, { userId: "user-1", postItId: "p1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["postIts", "quickLists"]);
  });

  it("answers 404 for a post-it that isn't this user's", async () => {
    vi.mocked(deletePostIt).mockResolvedValueOnce(null);

    expect((await DELETE(request("DELETE"), forPostIt)).status).toBe(404);
  });
});
