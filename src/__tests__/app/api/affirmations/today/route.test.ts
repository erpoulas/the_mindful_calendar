// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { PUT } from "@/app/api/affirmations/today/route";
import { keepAffirmationUntil, setTodayAffirmation } from "@/lib/affirmations";
import { forgetStoredFromRoute } from "@/lib/stored-results";

const TODAY = new Date("2026-12-10T00:00:00Z");
vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/stored-reads", () => ({ storedTimezone: vi.fn(async () => "America/Denver") }));
vi.mock("@/lib/affirmations", () => ({
  keepAffirmationUntil: vi.fn(() => new Date("2026-12-10T00:00:00Z")),
  setTodayAffirmation: vi.fn(async () => ({})),
}));

const noParams = { params: Promise.resolve({}) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/affirmations/today", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PUT /api/affirmations/today", () => {
  it("sets today's affirmation, pinned or just for today, counted in the user's zone", async () => {
    const response = await PUT(request("PUT", { text: " I can rest ", pinned: false }), noParams);

    expect(await response.json()).toEqual({ text: "I can rest", keepUntil: { $date: TODAY.toISOString() } });
    expect(keepAffirmationUntil).toHaveBeenCalledWith(false, "America/Denver");
    expect(setTodayAffirmation).toHaveBeenCalledWith({}, { userId: "user-1", text: "I can rest", keepUntil: TODAY });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["affirmations"]);
  });

  it("turns down a blank one, or one that doesn't say whether it's pinned", async () => {
    expect((await PUT(request("PUT", { text: "", pinned: true }), noParams)).status).toBe(400);
    expect((await PUT(request("PUT", { text: "Hi" }), noParams)).status).toBe(400);
    expect(setTodayAffirmation).not.toHaveBeenCalled();
  });
});
