// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/quick-lists/[listId]/route";
import { deleteQuickList, updateQuickList } from "@/lib/quick-lists";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/quick-lists", () => ({
  updateQuickList: vi.fn(async () => ({ id: "l1", name: "Errands" })),
  deleteQuickList: vi.fn(async () => ({ id: "l1" })),
}));

const forList = { params: Promise.resolve({ listId: "l1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/quick-lists/l1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/quick-lists/[listId]", () => {
  it("renames the list and forgets the stored lists", async () => {
    const response = await PATCH(request("PATCH", { name: "Errands" }), forList);

    expect(response.status).toBe(200);
    expect(updateQuickList).toHaveBeenCalledWith({}, { userId: "user-1", quickListId: "l1", name: "Errands" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["quickLists"]);
  });

  it("answers 404 for a list that isn't this user's", async () => {
    vi.mocked(updateQuickList).mockResolvedValueOnce(null);

    expect((await PATCH(request("PATCH", { name: "Mine" }), forList)).status).toBe(404);
  });
});

describe("DELETE /api/quick-lists/[listId]", () => {
  it("deletes the list with its items", async () => {
    const response = await DELETE(request("DELETE"), forList);

    expect(response.status).toBe(200);
    expect(deleteQuickList).toHaveBeenCalledWith({}, { userId: "user-1", quickListId: "l1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["quickLists"]);
  });

  it("answers 404 for the Post-its list or another user's", async () => {
    vi.mocked(deleteQuickList).mockResolvedValueOnce(null);

    expect((await DELETE(request("DELETE"), forList)).status).toBe(404);
  });
});
