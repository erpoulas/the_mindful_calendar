// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { POST } from "@/app/api/quick-list-items/[itemId]/post-it/route";
import { promoteQuickListItemToPostIt } from "@/lib/post-its";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/post-its", () => ({ promoteQuickListItemToPostIt: vi.fn(async () => ({ id: "p1" })) }));

const forItem = { params: Promise.resolve({ itemId: "i1" }) };
const request = () =>
  new Request("http://localhost/api/quick-list-items/i1/post-it", { method: "POST" }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/quick-list-items/[itemId]/post-it", () => {
  it("moves the item onto the post-its", async () => {
    const response = await POST(request(), forItem);

    expect(response.status).toBe(200);
    expect(promoteQuickListItemToPostIt).toHaveBeenCalledWith({}, { userId: "user-1", itemId: "i1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["postIts", "quickLists"]);
  });

  it("answers 404 for an item that isn't this user's, or is a post-it already", async () => {
    vi.mocked(promoteQuickListItemToPostIt).mockResolvedValueOnce(null);

    expect((await POST(request(), forItem)).status).toBe(404);
  });
});
