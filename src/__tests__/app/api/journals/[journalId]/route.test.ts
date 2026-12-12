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
import { DELETE, GET, PATCH } from "@/app/api/journals/[journalId]/route";
import { deleteJournal, updateJournal } from "@/lib/journals";
import { storedJournalDetail } from "@/lib/stored-reads";

vi.mock("@/lib/stored-reads", () => ({
  storedJournalDetail: vi.fn(async () => ({ id: "j1", name: "Gratitude", prompts: [], entries: [], schedule: null })),
}));
vi.mock("@/lib/journals", () => ({
  updateJournal: vi.fn(async () => ({ id: "j1" })),
  deleteJournal: vi.fn(async () => ({ id: "j1" })),
}));

const J1 = { journalId: "j1" };

describe("/api/journals/[journalId]", () => {
  it("GET answers with the journal's pages, prompts and schedule", async () => {
    expect(await (await call(GET, "GET", J1)).json()).toEqual({ id: "j1", name: "Gratitude", prompts: [], entries: [], schedule: null });
    expect(storedJournalDetail).toHaveBeenCalledWith("user-1", "j1");
  });

  it("GET answers 404 for a journal that isn't this user's", async () => {
    vi.mocked(storedJournalDetail).mockResolvedValueOnce(null);
    expect((await call(GET, "GET", J1)).status).toBe(404);
  });

  it("PATCH renames it, and forgets the events named after it", async () => {
    expect((await call(PATCH, "PATCH", J1, { name: "Thanks" })).status).toBe(200);
    expect(updateJournal).toHaveBeenCalledWith({}, { userId: "user-1", journalId: "j1", name: "Thanks" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals", "events"]);
  });

  it("DELETE deletes it, keeping its past events unless asked not to", async () => {
    expect((await call(DELETE, "DELETE", J1)).status).toBe(200);
    expect(deleteJournal).toHaveBeenLastCalledWith({}, { userId: "user-1", journalId: "j1", deletePastEvents: false });

    await call(DELETE, "DELETE", J1, { pastEvents: "delete" });
    expect(deleteJournal).toHaveBeenLastCalledWith({}, { userId: "user-1", journalId: "j1", deletePastEvents: true });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals", "events"]);
  });

  it("DELETE answers 404 for a journal that isn't this user's", async () => {
    vi.mocked(deleteJournal).mockResolvedValueOnce(null);
    expect((await call(DELETE, "DELETE", J1)).status).toBe(404);
  });
});
