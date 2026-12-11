// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/affirmations/[affirmationId]/route";
import { deleteAffirmation, updateAffirmationText } from "@/lib/affirmations";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/affirmations", () => ({
  updateAffirmationText: vi.fn(async () => ({ id: "a1", text: "I can rest" })),
  deleteAffirmation: vi.fn(async () => ({ id: "a1" })),
}));

const forAffirmation = { params: Promise.resolve({ affirmationId: "a1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/affirmations/a1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/affirmations/[affirmationId]", () => {
  it("saves the new text and forgets the stored list", async () => {
    const response = await PATCH(request("PATCH", { text: "I can rest" }), forAffirmation);

    expect(response.status).toBe(200);
    expect(updateAffirmationText).toHaveBeenCalledWith({}, { userId: "user-1", affirmationId: "a1", text: "I can rest" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["affirmations"]);
  });

  it("answers 404 for one that isn't this user's", async () => {
    vi.mocked(updateAffirmationText).mockResolvedValueOnce(null);

    const response = await PATCH(request("PATCH", { text: "Mine now" }), forAffirmation);

    expect(response.status).toBe(404);
  });
});

describe("DELETE /api/affirmations/[affirmationId]", () => {
  it("deletes it and forgets the stored list", async () => {
    const response = await DELETE(request("DELETE"), forAffirmation);

    expect(response.status).toBe(200);
    expect(deleteAffirmation).toHaveBeenCalledWith({}, { userId: "user-1", affirmationId: "a1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["affirmations"]);
  });

  it("answers 404 for one that isn't this user's", async () => {
    vi.mocked(deleteAffirmation).mockResolvedValueOnce(null);

    expect((await DELETE(request("DELETE"), forAffirmation)).status).toBe(404);
  });
});
