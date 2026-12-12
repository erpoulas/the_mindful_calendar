import { describe, expect, it } from "vitest";
import { toJournalDetail } from "@/lib/journal-detail";

const at = new Date("2026-12-01T20:00:00Z");

describe("toJournalDetail", () => {
  it("keeps just what the Journals popup shows", () => {
    const journal = {
      id: "j1",
      userId: "user-1",
      name: "Gratitude",
      createdAt: at,
      lastOpenedAt: at,
      prompts: [{ id: "p1", journalId: "j1", text: "Why?", createdAt: at }],
      entries: [
        { id: "e1", userId: "user-1", journalId: "j1", calendarEventId: "ev1", content: "Hi", promptText: null, mediaUrls: [], createdAt: at },
      ],
      schedule: { id: "s1", userId: "user-1", journalId: "j1", weekdays: [1, 3], startMinutes: 1260, durationMinutes: 15, createdAt: at, updatedAt: at },
    };

    expect(toJournalDetail(journal as unknown as Parameters<typeof toJournalDetail>[0])).toEqual({
      id: "j1",
      name: "Gratitude",
      prompts: [{ id: "p1", text: "Why?" }],
      entries: [{ id: "e1", content: "Hi", promptText: null, createdAt: at }],
      schedule: { weekdays: [1, 3], startMinutes: 1260, durationMinutes: 15 },
    });
  });

  it("has no schedule when none is set", () => {
    const journal = { id: "j1", name: "Dreams", prompts: [], entries: [], schedule: null };

    expect(toJournalDetail(journal as unknown as Parameters<typeof toJournalDetail>[0]).schedule).toBeNull();
  });
});
