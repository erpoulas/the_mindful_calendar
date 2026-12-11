// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { POST } from "@/app/api/quick-lists/[listId]/items/route";
import { addQuickListItem } from "@/lib/quick-lists";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/quick-lists", () => ({ addQuickListItem: vi.fn(async () => ({ id: "i1", text: "Milk" })) }));

const NEW_ID = "2b3c4d5e-6f7a-4b9c-8d1e-2f3a4b5c6d7e";
const forList = { params: Promise.resolve({ listId: "l1" }) };
const request = (body: unknown) =>
  new Request("http://localhost/api/quick-lists/l1/items", { method: "POST", body: JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/quick-lists/[listId]/items", () => {
  it("adds an item with the browser's id; on the Post-its list it's a post-it too", async () => {
    const response = await POST(request({ id: NEW_ID, text: " Milk " }), forList);

    expect(await response.json()).toEqual({ id: "i1", text: "Milk" });
    expect(addQuickListItem).toHaveBeenCalledWith({}, { userId: "user-1", quickListId: "l1", id: NEW_ID, text: "Milk" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["quickLists", "postIts"]);
  });

  it("answers 404 for a list that isn't this user's, and 400 for blank text", async () => {
    vi.mocked(addQuickListItem).mockResolvedValueOnce(null);

    expect((await POST(request({ text: "Milk" }), forList)).status).toBe(404);
    expect((await POST(request({ text: "" }), forList)).status).toBe(400);
  });
});
