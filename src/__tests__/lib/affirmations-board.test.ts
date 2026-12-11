import { afterEach, describe, expect, it, vi } from "vitest";
import { getTodayAffirmation } from "@/lib/affirmations";
import { readAffirmationsBoard } from "@/lib/affirmations-board";
import { storedTimezone } from "@/lib/stored-reads";

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-reads", () => ({
  storedAffirmations: vi.fn(async () => [{ id: "a1", text: "I can", userId: "user-1", createdAt: new Date() }]),
  storedTimezone: vi.fn(async () => "America/Denver"),
}));
vi.mock("@/lib/affirmations", () => ({
  getTodayAffirmation: vi.fn(async () => ({ text: "I can", isOverride: false, keepUntil: null })),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe("readAffirmationsBoard", () => {
  it("gives the list, today's affirmation in the user's zone, and that zone", async () => {
    expect(await readAffirmationsBoard("user-1")).toEqual({
      items: [{ id: "a1", text: "I can" }],
      today: { text: "I can", isOverride: false, keepUntil: null },
      timeZone: "America/Denver",
    });
    expect(getTodayAffirmation).toHaveBeenCalledWith({}, "user-1", "America/Denver");
  });

  it("uses a zone already looked up, without looking it up again", async () => {
    await readAffirmationsBoard("user-1", "Asia/Tokyo");

    expect(storedTimezone).not.toHaveBeenCalled();
    expect(getTodayAffirmation).toHaveBeenCalledWith({}, "user-1", "Asia/Tokyo");
  });
});
