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
import { DELETE } from "@/app/api/journal-prompts/[promptId]/route";
import { deleteJournalPrompt } from "@/lib/journals";

vi.mock("@/lib/journals", () => ({ deleteJournalPrompt: vi.fn(async () => ({ id: "p1" })) }));

describe("DELETE /api/journal-prompts/[promptId]", () => {
  it("deletes the prompt", async () => {
    expect((await call(DELETE, "DELETE", { promptId: "p1" })).status).toBe(200);
    expect(deleteJournalPrompt).toHaveBeenCalledWith({}, { userId: "user-1", promptId: "p1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals"]);
  });

  it("answers 404 for a prompt that isn't this user's", async () => {
    vi.mocked(deleteJournalPrompt).mockResolvedValueOnce(null);
    expect((await call(DELETE, "DELETE", { promptId: "p1" })).status).toBe(404);
  });
});
