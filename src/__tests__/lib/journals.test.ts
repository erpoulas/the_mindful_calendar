import { describe, expect, it, vi } from "vitest";
import { withRollback } from "@/test/withRollback";
import type { DbClient } from "@/lib/db";
import { getOrCreateJournalIntention } from "@/lib/intentions";
import { setUserTimezone } from "@/lib/user-settings";
import {
  addJournalPrompt,
  createJournal,
  createJournalEntry,
  deleteJournal,
  deleteJournalEntry,
  deleteJournalPrompt,
  getJournalDetail,
  getRandomJournalPrompt,
  listJournals,
  markJournalOpened,
  updateJournal,
  updateJournalEntry,
} from "@/lib/journals";

describe("createJournal", () => {
  it("creates a journal with the given name", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      expect(journal.name).toBe("Gratitude");
    });
  });
});

describe("listJournals", () => {
  it("never returns another user's journals", async () => {
    await withRollback(async (tx) => {
      await createJournal(tx, { userId: "test-user-1", name: "Mine" });
      await createJournal(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await listJournals(tx, "test-user-1");

      expect(result.map((j) => j.name)).toEqual(["Mine"]);
    });
  });

  it("returns the most recently opened first", async () => {
    await withRollback(async (tx) => {
      const gratitude = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      await createJournal(tx, { userId: "test-user-1", name: "Dreams" });
      await tx.journal.update({ where: { id: gratitude.id }, data: { lastOpenedAt: new Date("2020-01-01") } });

      const result = await listJournals(tx, "test-user-1");

      expect(result.map((j) => j.name)).toEqual(["Dreams", "Gratitude"]);
    });
  });
});

describe("markJournalOpened", () => {
  it("moves the journal to the front of the recently opened order", async () => {
    await withRollback(async (tx) => {
      const gratitude = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      await createJournal(tx, { userId: "test-user-1", name: "Dreams" });
      await tx.journal.update({ where: { id: gratitude.id }, data: { lastOpenedAt: new Date("2020-01-01") } });

      await markJournalOpened(tx, { userId: "test-user-1", journalId: gratitude.id });

      const result = await listJournals(tx, "test-user-1");
      expect(result[0].name).toBe("Gratitude");
    });
  });

  it("leaves another user's journal alone", async () => {
    await withRollback(async (tx) => {
      const theirs = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });
      await tx.journal.update({ where: { id: theirs.id }, data: { lastOpenedAt: new Date("2020-01-01") } });

      await markJournalOpened(tx, { userId: "test-user-1", journalId: theirs.id });

      const after = await tx.journal.findUniqueOrThrow({ where: { id: theirs.id } });
      expect(after.lastOpenedAt).toEqual(new Date("2020-01-01"));
    });
  });
});

describe("getJournalDetail", () => {
  it("returns null when the journal doesn't exist", async () => {
    await withRollback(async (tx) => {
      const result = await getJournalDetail(tx, {
        userId: "test-user-1",
        journalId: "does-not-exist",
      });
      expect(result).toBeNull();
    });
  });

  it("returns null when the journal belongs to another user", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await getJournalDetail(tx, {
        userId: "test-user-1",
        journalId: journal.id,
      });

      expect(result).toBeNull();
    });
  });

  it("returns the journal with its prompts and entries", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      await addJournalPrompt(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        text: "What went well today?",
      });
      await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        content: "The weather was nice.",
      });

      const result = await getJournalDetail(tx, {
        userId: "test-user-1",
        journalId: journal.id,
      });

      expect(result?.prompts.map((p) => p.text)).toEqual(["What went well today?"]);
      expect(result?.entries.map((e) => e.content)).toEqual(["The weather was nice."]);
    });
  });
});

describe("updateJournal", () => {
  it("renames the journal", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });

      const updated = await updateJournal(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        name: "Daily Gratitude",
      });

      expect(updated?.name).toBe("Daily Gratitude");
    });
  });

  it("renames its pages' calendar events too", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      const entry = await createJournalEntry(tx, { userId: "test-user-1", journalId: journal.id });
      const syncedAt = new Date("2026-01-01T00:00:00Z");
      await tx.calendarEvent.update({
        where: { id: entry!.calendarEventId },
        data: { lastSyncedAt: syncedAt, updatedAt: syncedAt },
      });

      await updateJournal(tx, { userId: "test-user-1", journalId: journal.id, name: "Daily Gratitude" });

      const event = await tx.calendarEvent.findUnique({ where: { id: entry!.calendarEventId } });
      expect(event?.title).toBe("Daily Gratitude");
      // Counts as an app edit, so the next sync renames it in Google too.
      expect(event!.updatedAt.getTime()).toBeGreaterThan(syncedAt.getTime());
    });
  });

  it("returns null when the journal doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await updateJournal(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        name: "Hijacked",
      });

      expect(result).toBeNull();
    });
  });
});

describe("deleteJournal", () => {
  it("deletes the journal and its prompts", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      await addJournalPrompt(tx, { userId: "test-user-1", journalId: journal.id, text: "Prompt" });

      await deleteJournal(tx, { userId: "test-user-1", journalId: journal.id });

      const result = await getJournalDetail(tx, { userId: "test-user-1", journalId: journal.id });
      expect(result).toBeNull();

      const prompts = await tx.journalPrompt.findMany({ where: { journalId: journal.id } });
      expect(prompts).toEqual([]);
    });
  });

  // Wall-clock "now" for these tests: noon on 26 Nov 2026.
  const NOW = new Date("2026-11-26T12:00:00Z");

  async function journalWithEvents(tx: DbClient) {
    const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
    const write = (startAt: string) =>
      createJournalEntry(tx, { userId: "test-user-1", journalId: journal.id, startAt: new Date(startAt) });
    const past = await write("2026-11-20T21:00:00Z");
    const future = await write("2026-11-30T21:00:00Z");
    // A past entry's event that also lives in Google.
    await tx.calendarEvent.update({ where: { id: past!.calendarEventId }, data: { googleEventId: "g-past" } });
    return { journal, pastEventId: past!.calendarEventId, futureEventId: future!.calendarEventId };
  }

  it("keeps its past entries' events on the calendar, but not its future ones", async () => {
    await withRollback(async (tx) => {
      const { journal, pastEventId, futureEventId } = await journalWithEvents(tx);

      await deleteJournal(tx, { userId: "test-user-1", journalId: journal.id, now: NOW });

      expect(await tx.calendarEvent.findUnique({ where: { id: pastEventId } })).not.toBeNull();
      expect(await tx.calendarEvent.findUnique({ where: { id: futureEventId } })).toBeNull();
    });
  });

  it("deletes its past entries' events too when asked, in Google as well", async () => {
    await withRollback(async (tx) => {
      const { journal, pastEventId, futureEventId } = await journalWithEvents(tx);

      await deleteJournal(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        deletePastEvents: true,
        now: NOW,
      });

      const left = await tx.calendarEvent.findMany({ where: { id: { in: [pastEventId, futureEventId] } } });
      expect(left).toEqual([]);
      expect(await tx.googleEventDeletion.findUnique({ where: { googleEventId: "g-past" } })).not.toBeNull();
    });
  });

  it("returns null when the journal doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await deleteJournal(tx, { userId: "test-user-1", journalId: journal.id });

      expect(result).toBeNull();
    });
  });
});

describe("addJournalPrompt", () => {
  it("adds a prompt to the journal's pool", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });

      const prompt = await addJournalPrompt(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        text: "What made you smile today?",
      });

      expect(prompt?.text).toBe("What made you smile today?");
    });
  });

  it("returns null when the journal doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await addJournalPrompt(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        text: "Sneaky prompt",
      });

      expect(result).toBeNull();
    });
  });
});

describe("deleteJournalPrompt", () => {
  it("deletes the prompt", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      const prompt = await addJournalPrompt(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        text: "Prompt",
      });

      await deleteJournalPrompt(tx, { userId: "test-user-1", promptId: prompt!.id });

      const detail = await getJournalDetail(tx, { userId: "test-user-1", journalId: journal.id });
      expect(detail?.prompts).toEqual([]);
    });
  });

  it("returns null when the prompt's journal doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });
      const prompt = await addJournalPrompt(tx, {
        userId: "test-user-2",
        journalId: journal.id,
        text: "Sneaky prompt",
      });

      const result = await deleteJournalPrompt(tx, {
        userId: "test-user-1",
        promptId: prompt!.id,
      });

      expect(result).toBeNull();
    });
  });
});

describe("getRandomJournalPrompt", () => {
  it("returns null when the pool is empty", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });

      const result = await getRandomJournalPrompt(tx, {
        userId: "test-user-1",
        journalId: journal.id,
      });

      expect(result).toBeNull();
    });
  });

  it("returns one of the journal's own prompts", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      await addJournalPrompt(tx, { userId: "test-user-1", journalId: journal.id, text: "A" });
      await addJournalPrompt(tx, { userId: "test-user-1", journalId: journal.id, text: "B" });

      const result = await getRandomJournalPrompt(tx, {
        userId: "test-user-1",
        journalId: journal.id,
      });

      expect(["A", "B"]).toContain(result?.text);
    });
  });
});

describe("createJournalEntry", () => {
  it("creates an entry with its own linked calendar event", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });

      const entry = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        promptText: "What went well today?",
        content: "Got outside for a walk.",
      });

      expect(entry?.promptText).toBe("What went well today?");
      expect(entry?.content).toBe("Got outside for a walk.");

      const event = await tx.calendarEvent.findUnique({
        where: { id: entry!.calendarEventId },
      });
      // Titled after the journal, never the page's prompt.
      expect(event?.title).toBe("Gratitude");
    });
  });

  it("tags the linked event to the automatic Journal intention with no setup", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });

      const entry = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        content: "Spontaneous entry",
      });

      const journalIntention = await getOrCreateJournalIntention(tx, "test-user-1");
      const event = await tx.calendarEvent.findUnique({
        where: { id: entry!.calendarEventId },
        include: { intentions: true },
      });

      expect(event?.intentions.map((ei) => ei.intentionId)).toContain(journalIntention.id);
    });
  });

  it("can also tag additional intentions", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Food Diary" });
      const health = await tx.intention.create({
        data: { userId: "test-user-1", name: "Health" },
      });

      const entry = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        content: "Ate well today",
        intentionIds: [health.id],
      });

      const event = await tx.calendarEvent.findUnique({
        where: { id: entry!.calendarEventId },
        include: { intentions: true },
      });

      expect(event?.intentions.map((ei) => ei.intentionId)).toContain(health.id);
    });
  });

  it("places a spontaneous entry at the user's wall-clock time, not UTC", async () => {
    // 1:00am UTC on Nov 19 is 8:00pm on Nov 18 in New York.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-19T01:00:00Z"));
    try {
      await withRollback(async (tx) => {
        await setUserTimezone(tx, { userId: "test-user-1", timezone: "America/New_York" });
        const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });

        const entry = await createJournalEntry(tx, {
          userId: "test-user-1",
          journalId: journal.id,
          content: "Evening reflection",
        });

        const event = await tx.calendarEvent.findUnique({
          where: { id: entry!.calendarEventId },
        });
        expect(event?.startAt).toEqual(new Date("2026-11-18T20:00:00Z"));
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("supports pre-scheduling a future entry time", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      const startAt = new Date("2026-12-01T08:00:00Z");

      const entry = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        startAt,
      });

      const event = await tx.calendarEvent.findUnique({
        where: { id: entry!.calendarEventId },
      });
      expect(event?.startAt).toEqual(startAt);
    });
  });

  it("returns null when the journal doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });

      const result = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        content: "Sneaky entry",
      });

      expect(result).toBeNull();
    });
  });
});

describe("updateJournalEntry", () => {
  it("updates the entry's content", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      const entry = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
      });

      const updated = await updateJournalEntry(tx, {
        userId: "test-user-1",
        entryId: entry!.id,
        content: "Filled in later",
      });

      expect(updated?.content).toBe("Filled in later");
    });
  });

  it("changes or clears the entry's prompt, leaving its text alone", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      const entry = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        promptText: "What went well?",
        content: "The walk",
      });

      const renamed = await updateJournalEntry(tx, {
        userId: "test-user-1",
        entryId: entry!.id,
        promptText: "What made you smile?",
      });
      expect(renamed?.promptText).toBe("What made you smile?");
      expect(renamed?.content).toBe("The walk");

      const cleared = await updateJournalEntry(tx, {
        userId: "test-user-1",
        entryId: entry!.id,
        promptText: null,
      });
      expect(cleared?.promptText).toBeNull();
    });
  });

  it("leaves the entry's calendar event titled after the journal when its prompt changes", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      const entry = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
        promptText: "What went well?",
      });

      await updateJournalEntry(tx, {
        userId: "test-user-1",
        entryId: entry!.id,
        promptText: "What made you smile?",
      });

      const event = await tx.calendarEvent.findUnique({ where: { id: entry!.calendarEventId } });
      expect(event?.title).toBe("Gratitude");
    });
  });

  it("returns null when the entry doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });
      const entry = await createJournalEntry(tx, {
        userId: "test-user-2",
        journalId: journal.id,
      });

      const result = await updateJournalEntry(tx, {
        userId: "test-user-1",
        entryId: entry!.id,
        content: "Sneaky edit",
      });

      expect(result).toBeNull();
    });
  });
});

describe("deleteJournalEntry", () => {
  it("deletes the entry and its linked calendar event", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      const entry = await createJournalEntry(tx, {
        userId: "test-user-1",
        journalId: journal.id,
      });
      const eventId = entry!.calendarEventId;

      await deleteJournalEntry(tx, { userId: "test-user-1", entryId: entry!.id });

      const event = await tx.calendarEvent.findUnique({ where: { id: eventId } });
      expect(event).toBeNull();
    });
  });

  it("leaves a note to delete the event from Google too when it was synced", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", name: "Gratitude" });
      const entry = await createJournalEntry(tx, { userId: "test-user-1", journalId: journal.id });
      await tx.calendarEvent.update({
        where: { id: entry!.calendarEventId },
        data: { googleEventId: "google-journal" },
      });

      await deleteJournalEntry(tx, { userId: "test-user-1", entryId: entry!.id });

      const deletion = await tx.googleEventDeletion.findUnique({
        where: { googleEventId: "google-journal" },
      });
      expect(deletion?.userId).toBe("test-user-1");
    });
  });

  it("returns null when the entry doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-2", name: "Theirs" });
      const entry = await createJournalEntry(tx, {
        userId: "test-user-2",
        journalId: journal.id,
      });

      const result = await deleteJournalEntry(tx, {
        userId: "test-user-1",
        entryId: entry!.id,
      });

      expect(result).toBeNull();
    });
  });
});

// Ids made in the browser: saving the same one again returns the first copy.
describe("saving the browser's id twice", () => {
  const ids = {
    journal: "0d6f3a52-8a3e-4d4f-9a2b-7c1d2e3f4a5b",
    prompt: "1d6f3a52-8a3e-4d4f-9a2b-7c1d2e3f4a5b",
    entry: "2d6f3a52-8a3e-4d4f-9a2b-7c1d2e3f4a5b",
  };

  it("keeps one journal, one prompt and one page (with one event)", async () => {
    await withRollback(async (tx) => {
      const journal = await createJournal(tx, { userId: "test-user-1", id: ids.journal, name: "Gratitude" });
      expect((await createJournal(tx, { userId: "test-user-1", id: ids.journal, name: "Gratitude" })).id).toBe(journal.id);

      const prompt = await addJournalPrompt(tx, { userId: "test-user-1", journalId: journal.id, id: ids.prompt, text: "Why?" });
      const promptAgain = await addJournalPrompt(tx, { userId: "test-user-1", journalId: journal.id, id: ids.prompt, text: "Why?" });
      expect(promptAgain?.id).toBe(prompt?.id);

      const entry = await createJournalEntry(tx, { userId: "test-user-1", journalId: journal.id, id: ids.entry, content: "Hi" });
      const entryAgain = await createJournalEntry(tx, { userId: "test-user-1", journalId: journal.id, id: ids.entry, content: "Hi" });
      expect(entryAgain?.id).toBe(entry?.id);

      const detail = await getJournalDetail(tx, { userId: "test-user-1", journalId: journal.id });
      expect(detail?.prompts).toHaveLength(1);
      expect(detail?.entries).toHaveLength(1);
      expect(await tx.calendarEvent.count({ where: { userId: "test-user-1", journalEntry: { journalId: journal.id } } })).toBe(1);
    });
  });
});
