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
import { PUT } from "@/app/api/journals/[journalId]/schedule/route";
import { setJournalSchedule } from "@/lib/journal-schedules";

vi.mock("@/lib/journal-schedules", () => ({ setJournalSchedule: vi.fn(async () => null) }));

describe("PUT /api/journals/[journalId]/schedule", () => {
  it("sets the journal time (no days turns it off)", async () => {
    expect((await call(PUT, "PUT", { journalId: "j1" }, { weekdays: [1, 3], startMinutes: 1260, durationMinutes: 15 })).status).toBe(200);
    expect(setJournalSchedule).toHaveBeenCalledWith({}, { userId: "user-1", journalId: "j1", weekdays: [1, 3], startMinutes: 1260, durationMinutes: 15 });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["journals"]);
  });

  it("turns down a day that doesn't exist", async () => {
    expect((await call(PUT, "PUT", { journalId: "j1" }, { weekdays: [8], startMinutes: 0, durationMinutes: 15 })).status).toBe(400);
  });
});
