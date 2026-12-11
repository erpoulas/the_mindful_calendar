// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/quick-list-items/[itemId]/route";
import { deleteQuickListItem, setQuickListItemDone, updateQuickListItemText } from "@/lib/quick-lists";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/quick-lists", () => ({
  updateQuickListItemText: vi.fn(async () => ({ id: "i1" })),
  setQuickListItemDone: vi.fn(async () => ({ id: "i1" })),
  deleteQuickListItem: vi.fn(async () => ({ id: "i1" })),
}));

const forItem = { params: Promise.resolve({ itemId: "i1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/quick-list-items/i1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/quick-list-items/[itemId]", () => {
  it("saves new text (and the post-it's, on the Post-its list)", async () => {
    const response = await PATCH(request("PATCH", { text: " Oat milk " }), forItem);

    expect(response.status).toBe(200);
    expect(updateQuickListItemText).toHaveBeenCalledWith({}, { userId: "user-1", itemId: "i1", text: "Oat milk" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["quickLists", "postIts"]);
  });

  it("ticks it off or back on", async () => {
    await PATCH(request("PATCH", { done: true }), forItem);

    expect(setQuickListItemDone).toHaveBeenCalledWith({}, { userId: "user-1", itemId: "i1", done: true });
    expect(updateQuickListItemText).not.toHaveBeenCalled();
  });

  it("answers 404 for an item that isn't this user's, and 400 for blank text", async () => {
    vi.mocked(setQuickListItemDone).mockResolvedValueOnce(null);

    expect((await PATCH(request("PATCH", { done: false }), forItem)).status).toBe(404);
    expect((await PATCH(request("PATCH", { text: "" }), forItem)).status).toBe(400);
  });
});

describe("DELETE /api/quick-list-items/[itemId]", () => {
  it("deletes the item (and its post-it)", async () => {
    const response = await DELETE(request("DELETE"), forItem);

    expect(response.status).toBe(200);
    expect(deleteQuickListItem).toHaveBeenCalledWith({}, { userId: "user-1", itemId: "i1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["quickLists", "postIts"]);
  });
});
