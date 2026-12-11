// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { POST } from "@/app/api/quick-lists/[listId]/opened/route";
import { markQuickListOpened } from "@/lib/quick-lists";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/quick-lists", () => ({ markQuickListOpened: vi.fn(async () => {}) }));

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/quick-lists/[listId]/opened", () => {
  it("remembers the list was opened, for the recent tabs", async () => {
    const response = await POST(
      new Request("http://localhost/api/quick-lists/l1/opened", { method: "POST" }) as unknown as NextRequest,
      { params: Promise.resolve({ listId: "l1" }) },
    );

    expect(response.status).toBe(200);
    expect(markQuickListOpened).toHaveBeenCalledWith({}, { userId: "user-1", quickListId: "l1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["quickLists"]);
  });
});
