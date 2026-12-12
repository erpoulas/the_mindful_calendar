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
import { POST } from "@/app/api/journals/[journalId]/opened/route";
import { markJournalOpened } from "@/lib/journals";

vi.mock("@/lib/journals", () => ({ markJournalOpened: vi.fn(async () => undefined) }));

describe("POST /api/journals/[journalId]/opened", () => {
  it("remembers the journal was opened", async () => {
    expect((await call(POST, "POST", { journalId: "j1" })).status).toBe(200);
    expect(markJournalOpened).toHaveBeenCalledWith({}, { userId: "user-1", journalId: "j1" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals"]);
  });
});
