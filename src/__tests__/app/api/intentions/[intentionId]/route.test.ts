// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/intentions/[intentionId]/route";
import { deleteIntention, JournalIntentionLockedError, setIntentionColor, updateIntention } from "@/lib/intentions";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/intentions", async (importOriginal) => ({
  JournalIntentionLockedError: (await importOriginal<typeof import("@/lib/intentions")>()).JournalIntentionLockedError,
  updateIntention: vi.fn(async () => ({ id: "i1" })),
  setIntentionColor: vi.fn(async () => ({ id: "i1" })),
  deleteIntention: vi.fn(async () => ({ id: "i1" })),
}));

const forIntention = { params: Promise.resolve({ intentionId: "i1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/intentions/i1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;
const mine = { userId: "user-1", intentionId: "i1" };

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/intentions/[intentionId]", () => {
  it("renames it from the edit form, forgetting the intentions and the events drawn in its color", async () => {
    expect((await PATCH(request("PATCH", { name: "Health", color: "sage" }), forIntention)).status).toBe(200);

    expect(updateIntention).toHaveBeenCalledWith({}, { ...mine, name: "Health", color: "sage" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["intentions", "events"]);
  });

  it("recolors it alone, or takes its color off", async () => {
    await PATCH(request("PATCH", { color: "sage" }), forIntention);
    await PATCH(request("PATCH", { color: null }), forIntention);

    expect(setIntentionColor).toHaveBeenNthCalledWith(1, {}, { ...mine, color: "sage" });
    expect(setIntentionColor).toHaveBeenNthCalledWith(2, {}, { ...mine, color: null });
    expect(updateIntention).not.toHaveBeenCalled();
  });

  it("answers 404 for another user's intention", async () => {
    vi.mocked(setIntentionColor).mockResolvedValueOnce(null);

    expect((await PATCH(request("PATCH", { color: null }), forIntention)).status).toBe(404);
  });
});

describe("DELETE /api/intentions/[intentionId]", () => {
  it("deletes it, forgetting everything that was tagged with it", async () => {
    expect((await DELETE(request("DELETE"), forIntention)).status).toBe(200);

    expect(deleteIntention).toHaveBeenCalledWith({}, mine);
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["intentions", "events", "projects", "dopamineMenu"]);
  });

  it("refuses the built-in Journal intention", async () => {
    vi.mocked(deleteIntention).mockRejectedValueOnce(new JournalIntentionLockedError());

    expect((await DELETE(request("DELETE"), forIntention)).status).toBe(400);
  });
});
