// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PUT } from "@/app/api/affirmations/today/route";
import { clearTodayAffirmation, keepAffirmationUntil, setTodayAffirmation } from "@/lib/affirmations";
import { forgetStoredFromRoute } from "@/lib/stored-results";

const LAST_DAY = new Date("2026-12-16T00:00:00Z");
vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/stored-reads", () => ({ storedTimezone: vi.fn(async () => "America/Denver") }));
vi.mock("@/lib/affirmations", () => ({
  keepAffirmationUntil: vi.fn(() => new Date("2026-12-16T00:00:00Z")),
  setTodayAffirmation: vi.fn(async () => ({})),
  clearTodayAffirmation: vi.fn(async () => {}),
}));

const noParams = { params: Promise.resolve({}) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/affirmations/today", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PUT /api/affirmations/today", () => {
  it("pins the affirmation for as long as chosen, counted in the user's zone", async () => {
    const response = await PUT(request("PUT", { text: " I can rest ", keepFor: "week" }), noParams);

    expect(await response.json()).toEqual({ text: "I can rest", isOverride: true, keepUntil: { $date: LAST_DAY.toISOString() } });
    expect(keepAffirmationUntil).toHaveBeenCalledWith("week", "America/Denver");
    expect(setTodayAffirmation).toHaveBeenCalledWith({}, { userId: "user-1", text: "I can rest", keepUntil: LAST_DAY });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["affirmations"]);
  });

  it("turns down a blank one, or an unknown length of time", async () => {
    expect((await PUT(request("PUT", { text: "", keepFor: "week" }), noParams)).status).toBe(400);
    expect((await PUT(request("PUT", { text: "Hi", keepFor: "year" }), noParams)).status).toBe(400);
    expect(setTodayAffirmation).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/affirmations/today", () => {
  it("unpins, going back to the daily pick", async () => {
    const response = await DELETE(request("DELETE"), noParams);

    expect(response.status).toBe(200);
    expect(clearTodayAffirmation).toHaveBeenCalledWith({}, "user-1");
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["affirmations"]);
  });
});
