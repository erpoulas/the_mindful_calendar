import { describe, expect, it } from "vitest";
import type { DbClient } from "@/lib/db";
import { withRollback } from "@/test/withRollback";
import { createCalendarEvent } from "@/lib/calendar-events";
import {
  createIntention,
  deleteIntention,
  getIntentionDetail,
  getOrCreateJournalIntention,
  listIntentions,
  setIntentionColor,
  updateIntention,
} from "@/lib/intentions";

// Test-only helper: creates a calendar event tagged to an intention.
function tagEvent(
  client: DbClient,
  data: { userId: string; intentionId: string; startAt?: Date; projectId?: string },
) {
  return createCalendarEvent(client, {
    userId: data.userId,
    title: "Test event",
    startAt: data.startAt,
    projectId: data.projectId,
    intentionIds: [data.intentionId],
  });
}

describe("createIntention", () => {
  it("creates an intention with the given name for the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, {
        userId: "test-user-1",
        name: "Health",
      });

      expect(intention.name).toBe("Health");
      expect(intention.userId).toBe("test-user-1");
      expect(intention.isSystem).toBe(false);
      expect(intention.color).toBeNull();
    });
  });

  it("stores an optional color when provided", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, {
        userId: "test-user-1",
        name: "Creativity",
        color: "#4a6a99",
      });

      expect(intention.color).toBe("#4a6a99");
    });
  });
});

describe("listIntentions", () => {
  it("returns an empty list for a user with no intentions", async () => {
    await withRollback(async (tx) => {
      const result = await listIntentions(tx, "test-user-1");
      expect(result).toEqual([]);
    });
  });

  it("returns all of the given user's intentions", async () => {
    await withRollback(async (tx) => {
      await createIntention(tx, { userId: "test-user-1", name: "Health" });
      await createIntention(tx, { userId: "test-user-1", name: "Creativity" });

      const result = await listIntentions(tx, "test-user-1");

      expect(result.map((i) => i.name).sort()).toEqual(["Creativity", "Health"]);
    });
  });

  it("never returns another user's intentions", async () => {
    await withRollback(async (tx) => {
      await createIntention(tx, { userId: "test-user-1", name: "Health" });
      await createIntention(tx, { userId: "test-user-2", name: "Someone else's" });

      const result = await listIntentions(tx, "test-user-1");

      expect(result.map((i) => i.name)).toEqual(["Health"]);
    });
  });
});

describe("getIntentionDetail", () => {
  const reference = new Date("2026-08-13T12:00:00Z");

  it("returns null when the intention doesn't exist", async () => {
    await withRollback(async (tx) => {
      const result = await getIntentionDetail(tx, {
        userId: "test-user-1",
        intentionId: "does-not-exist",
        referenceDate: reference,
      });
      expect(result).toBeNull();
    });
  });

  it("returns null when the intention belongs to another user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });

      const result = await getIntentionDetail(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        referenceDate: reference,
      });

      expect(result).toBeNull();
    });
  });

  it("returns the intention with an all-zero streak when nothing is tagged to it", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });

      const result = await getIntentionDetail(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        referenceDate: reference,
      });

      expect(result?.intention.name).toBe("Health");
      expect(result?.weeklyStreak).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    });
  });

  it("counts events tagged directly to the intention with no project attached", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      await tagEvent(tx, { userId: "test-user-1", intentionId: intention.id, startAt: reference });

      const result = await getIntentionDetail(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        referenceDate: reference,
      });

      expect(result?.weeklyStreak).toEqual([0, 0, 0, 0, 0, 0, 0, 1]);
    });
  });

  it("does not count events that have a Project attached", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const project = await tx.project.create({
        data: { userId: "test-user-1", title: "Train for a 5k", endGoal: "Run the race" },
      });
      await tagEvent(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        startAt: reference,
        projectId: project.id,
      });

      const result = await getIntentionDetail(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        referenceDate: reference,
      });

      expect(result?.weeklyStreak).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    });
  });

  it("does not count events tagged to a different intention", async () => {
    await withRollback(async (tx) => {
      const health = await createIntention(tx, { userId: "test-user-1", name: "Health" });
      const family = await createIntention(tx, { userId: "test-user-1", name: "Family" });
      await tagEvent(tx, { userId: "test-user-1", intentionId: family.id, startAt: reference });

      const result = await getIntentionDetail(tx, {
        userId: "test-user-1",
        intentionId: health.id,
        referenceDate: reference,
      });

      expect(result?.weeklyStreak).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    });
  });
});

describe("updateIntention", () => {
  it("updates the name and color", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });

      const updated = await updateIntention(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        name: "Wellness",
        color: "#4a6a99",
      });

      expect(updated?.name).toBe("Wellness");
      expect(updated?.color).toBe("#4a6a99");
    });
  });

  it("clears the color when it's omitted from the update (full-form edit, not a partial patch)", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, {
        userId: "test-user-1",
        name: "Health",
        color: "#4a6a99",
      });

      const updated = await updateIntention(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        name: "Health",
      });

      expect(updated?.color).toBeNull();
    });
  });

  it("marks the intention's Google-synced events as edited when its color changes, so the next sync sends the new color", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health", color: "sage" });
      const lastSync = new Date("2026-11-01T00:00:00Z");
      const event = await tagEvent(tx, { userId: "test-user-1", intentionId: intention.id });
      await tx.calendarEvent.update({
        where: { id: event.id },
        data: { googleEventId: "google-1", lastSyncedAt: lastSync, updatedAt: lastSync },
      });

      await updateIntention(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        name: "Health",
        color: "tomato",
      });

      const row = await tx.calendarEvent.findUniqueOrThrow({ where: { id: event.id } });
      expect(row.updatedAt.getTime()).toBeGreaterThan(lastSync.getTime());
    });
  });

  it("leaves the intention's events alone when the color stays the same", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health", color: "sage" });
      const lastSync = new Date("2026-11-01T00:00:00Z");
      const event = await tagEvent(tx, { userId: "test-user-1", intentionId: intention.id });
      await tx.calendarEvent.update({
        where: { id: event.id },
        data: { googleEventId: "google-1", lastSyncedAt: lastSync, updatedAt: lastSync },
      });

      await updateIntention(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        name: "Wellness",
        color: "sage",
      });

      const row = await tx.calendarEvent.findUniqueOrThrow({ where: { id: event.id } });
      expect(row.updatedAt).toEqual(lastSync);
    });
  });

  it("returns null when the intention doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });

      const result = await updateIntention(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        name: "Hijacked",
      });

      expect(result).toBeNull();
    });
  });
});

describe("setIntentionColor", () => {
  it("changes only the color, keeping the name", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health", color: "sage" });

      const updated = await setIntentionColor(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        color: "tomato",
      });

      expect(updated?.name).toBe("Health");
      expect(updated?.color).toBe("tomato");
    });
  });

  it("clears the color when given null", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health", color: "sage" });

      const updated = await setIntentionColor(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        color: null,
      });

      expect(updated?.color).toBeNull();
    });
  });

  it("works on the automatic Journal intention, which can't be renamed or deleted", async () => {
    await withRollback(async (tx) => {
      const journal = await getOrCreateJournalIntention(tx, "test-user-1");

      const updated = await setIntentionColor(tx, {
        userId: "test-user-1",
        intentionId: journal.id,
        color: "grape",
      });

      expect(updated?.color).toBe("grape");
      expect(updated?.name).toBe("Journal");
    });
  });

  it("marks the intention's Google-synced events as edited, so the next sync sends the new color", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health", color: "sage" });
      const lastSync = new Date("2026-11-01T00:00:00Z");
      const event = await tagEvent(tx, { userId: "test-user-1", intentionId: intention.id });
      await tx.calendarEvent.update({
        where: { id: event.id },
        data: { googleEventId: "google-1", lastSyncedAt: lastSync, updatedAt: lastSync },
      });

      await setIntentionColor(tx, { userId: "test-user-1", intentionId: intention.id, color: "tomato" });

      const row = await tx.calendarEvent.findUniqueOrThrow({ where: { id: event.id } });
      expect(row.updatedAt.getTime()).toBeGreaterThan(lastSync.getTime());
    });
  });

  it("returns null when the intention doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });

      const result = await setIntentionColor(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
        color: "tomato",
      });

      expect(result).toBeNull();
    });
  });
});

describe("deleteIntention", () => {
  it("deletes the intention", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-1", name: "Health" });

      await deleteIntention(tx, { userId: "test-user-1", intentionId: intention.id });

      const result = await listIntentions(tx, "test-user-1");
      expect(result).toEqual([]);
    });
  });

  it("returns null when the intention doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const intention = await createIntention(tx, { userId: "test-user-2", name: "Health" });

      const result = await deleteIntention(tx, {
        userId: "test-user-1",
        intentionId: intention.id,
      });

      expect(result).toBeNull();
    });
  });

  it("refuses to delete the automatic system intention", async () => {
    await withRollback(async (tx) => {
      const journal = await tx.intention.create({
        data: { userId: "test-user-1", name: "Journal", isSystem: true },
      });

      await expect(
        deleteIntention(tx, { userId: "test-user-1", intentionId: journal.id }),
      ).rejects.toThrow();
    });
  });
});

describe("getOrCreateJournalIntention", () => {
  it("creates the system Journal intention when none exists", async () => {
    await withRollback(async (tx) => {
      const journal = await getOrCreateJournalIntention(tx, "test-user-1");

      expect(journal.name).toBe("Journal");
      expect(journal.isSystem).toBe(true);
      expect(journal.userId).toBe("test-user-1");
    });
  });

  it("returns the existing system intention instead of creating a second one", async () => {
    await withRollback(async (tx) => {
      const first = await getOrCreateJournalIntention(tx, "test-user-1");
      const second = await getOrCreateJournalIntention(tx, "test-user-1");

      expect(second.id).toBe(first.id);

      const all = await listIntentions(tx, "test-user-1");
      expect(all.filter((i) => i.isSystem)).toHaveLength(1);
    });
  });
});

describe("createIntention with the browser's id", () => {
  it("makes it only once when saved again", async () => {
    await withRollback(async (tx) => {
      const id = "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";

      const first = await createIntention(tx, { userId: "test-user-1", id, name: "Health" });
      const again = await createIntention(tx, { userId: "test-user-1", id, name: "Health" });

      expect(first.id).toBe(id);
      expect(again.id).toBe(id);
      expect(await listIntentions(tx, "test-user-1")).toHaveLength(1);
    });
  });
});
