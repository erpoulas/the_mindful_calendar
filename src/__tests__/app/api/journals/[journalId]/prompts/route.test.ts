// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));

const NEW_ID = "1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d";
const call = (handler: (request: NextRequest, context: { params: Promise<Record<string, string>> }) => Promise<Response>, method: string, params: Record<string, string>, body?: unknown) =>
  handler(
    new Request("http://localhost/api/x", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest,
    { params: Promise.resolve(params) },
  );

afterEach(() => {
  vi.clearAllMocks();
});
import { POST } from "@/app/api/journals/[journalId]/prompts/route";
import { addJournalPrompt } from "@/lib/journals";

vi.mock("@/lib/journals", () => ({ addJournalPrompt: vi.fn(async () => ({ id: NEW_ID })) }));

describe("POST /api/journals/[journalId]/prompts", () => {
  it("adds a prompt with the browser's id", async () => {
    expect((await call(POST, "POST", { journalId: "j1" }, { id: NEW_ID, text: " Why? " })).status).toBe(200);
    expect(addJournalPrompt).toHaveBeenCalledWith({}, { userId: "user-1", journalId: "j1", id: NEW_ID, text: "Why?" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals"]);
  });

  it("answers 404 for a journal that isn't this user's", async () => {
    vi.mocked(addJournalPrompt).mockResolvedValueOnce(null);
    expect((await call(POST, "POST", { journalId: "j1" }, { text: "Why?" })).status).toBe(404);
  });
});
