// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "@/app/api/intentions/[intentionId]/weeks/route";
import { getIntentionDetail } from "@/lib/intentions";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-reads", () => ({ storedTimezone: vi.fn(async () => "America/Denver") }));
vi.mock("@/lib/intentions", () => ({ getIntentionDetail: vi.fn(async () => ({ intention: {}, weeklyStreak: [0, 2, 1] })) }));

const forIntention = { params: Promise.resolve({ intentionId: "i1" }) };
const get = () => GET(new Request("http://localhost/api/intentions/i1/weeks") as unknown as NextRequest, forIntention);

describe("GET /api/intentions/[intentionId]/weeks", () => {
  it("answers with how many events counted toward it each of the last weeks, up to today in the user's zone", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-11T03:00:00Z"), toFake: ["Date"] });
    const response = await get();
    vi.useRealTimers();

    expect(await response.json()).toEqual([0, 2, 1]);
    expect(getIntentionDetail).toHaveBeenCalledWith({}, {
      userId: "user-1",
      intentionId: "i1",
      // 8pm on the 10th in Denver, as a wall-clock time.
      referenceDate: new Date("2026-12-10T20:00:00Z"),
    });
  });

  it("answers 404 for another user's intention", async () => {
    vi.mocked(getIntentionDetail).mockResolvedValueOnce(null);

    expect((await get()).status).toBe(404);
  });
});
