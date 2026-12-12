// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));

const call = (handler: (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>, method: string, params: Record<string, string>, body?: unknown) =>
  handler(
    new Request("http://localhost/api/x", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest,
    { params: Promise.resolve(params) },
  );

afterEach(() => {
  vi.clearAllMocks();
});
import { DELETE, PATCH } from "@/app/api/journal-entries/[entryId]/route";
import { deleteJournalEntry, updateJournalEntry } from "@/lib/journals";

vi.mock("@/lib/journals", () => ({
  updateJournalEntry: vi.fn(async () => ({ id: "e1" })),
  deleteJournalEntry: vi.fn(async () => ({ id: "e1" })),
}));

const E1 = { entryId: "e1" };

describe("/api/journal-entries/[entryId]", () => {
  it("PATCH saves the page's writing, leaving its old prompt alone", async () => {
    expect((await call(PATCH, "PATCH", E1, { content: "More" })).status).toBe(200);
    expect(updateJournalEntry).toHaveBeenCalledWith({}, { userId: "user-1", entryId: "e1", content: "More", promptText: undefined });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals"]);
  });

  it("PATCH removes an emptied old prompt", async () => {
    await call(PATCH, "PATCH", E1, { content: "More", promptText: "" });
    expect(updateJournalEntry).toHaveBeenCalledWith({}, { userId: "user-1", entryId: "e1", content: "More", promptText: null });
  });

  it("DELETE deletes the page and its event", async () => {
    expect((await call(DELETE, "DELETE", E1)).status).toBe(200);
    expect(deleteJournalEntry).toHaveBeenCalledWith({}, { userId: "user-1", entryId: "e1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals", "events"]);
  });

  it("answers 404 for a page that isn't this user's", async () => {
    vi.mocked(updateJournalEntry).mockResolvedValueOnce(null);
    expect((await call(PATCH, "PATCH", E1, { content: "More" })).status).toBe(404);
  });
});
