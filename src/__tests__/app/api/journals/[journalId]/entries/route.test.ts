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
import { POST } from "@/app/api/journals/[journalId]/entries/route";
import { createJournalEntry } from "@/lib/journals";

vi.mock("@/lib/journals", () => ({ createJournalEntry: vi.fn(async () => ({ id: NEW_ID })) }));

describe("POST /api/journals/[journalId]/entries", () => {
  it("starts today's page with the browser's id, and forgets the events and intentions it adds to", async () => {
    expect((await call(POST, "POST", { journalId: "j1" }, { id: NEW_ID, content: "Dear journal" })).status).toBe(200);
    expect(createJournalEntry).toHaveBeenCalledWith({}, { userId: "user-1", journalId: "j1", id: NEW_ID, content: "Dear journal" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals", "events", "intentions"]);
  });

  it("answers 404 for a journal that isn't this user's", async () => {
    vi.mocked(createJournalEntry).mockResolvedValueOnce(null);
    expect((await call(POST, "POST", { journalId: "j1" }, { content: "Hi" })).status).toBe(404);
  });
});
