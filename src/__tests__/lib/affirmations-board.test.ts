import { afterEach, describe, expect, it, vi } from "vitest";
import { getChosenAffirmation } from "@/lib/affirmations";
import { readAffirmationsBoard } from "@/lib/affirmations-board";
import { storedTimezone } from "@/lib/stored-reads";

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-reads", () => ({
  storedAffirmations: vi.fn(async () => [{ id: "a1", text: "I can", userId: "user-1", createdAt: new Date() }]),
  storedTimezone: vi.fn(async () => "America/Denver"),
}));
vi.mock("@/lib/affirmations", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/affirmations")>()),
  getChosenAffirmation: vi.fn(async () => null),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe("readAffirmationsBoard", () => {
  it("gives the list, what's chosen for today, and what today's pick is worked out from", async () => {
    expect(await readAffirmationsBoard("user-1")).toEqual({
      items: [{ id: "a1", text: "I can" }],
      chosen: null,
      timeZone: "America/Denver",
      userId: "user-1",
    });
    expect(getChosenAffirmation).toHaveBeenCalledWith({}, "user-1", "America/Denver");
  });

  it("uses a zone already looked up, without looking it up again", async () => {
    await readAffirmationsBoard("user-1", "Asia/Tokyo");

    expect(storedTimezone).not.toHaveBeenCalled();
    expect(getChosenAffirmation).toHaveBeenCalledWith({}, "user-1", "Asia/Tokyo");
  });
});
