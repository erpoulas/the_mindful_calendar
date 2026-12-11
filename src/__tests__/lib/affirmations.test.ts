import { describe, expect, it } from "vitest";
import { withRollback } from "@/test/withRollback";
import {
  addAffirmation,
  clearTodayAffirmation,
  dailyAffirmationPick,
  deleteAffirmation,
  getPinnedAffirmation,
  getRandomAffirmation,
  getTodayAffirmation,
  keepAffirmationUntil,
  listAffirmations,
  pinnedAffirmationLabel,
  setTodayAffirmation,
  updateAffirmationText,
} from "@/lib/affirmations";

describe("addAffirmation", () => {
  it("adds an affirmation to the user's permanent pool", async () => {
    await withRollback(async (tx) => {
      const affirmation = await addAffirmation(tx, {
        userId: "test-user-1",
        text: "I am capable of hard things",
      });

      expect(affirmation.text).toBe("I am capable of hard things");
    });
  });

  it("with an id made by the browser, saving it again returns the first copy instead of adding a second", async () => {
    await withRollback(async (tx) => {
      const id = "0b8f6e2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b";
      const first = await addAffirmation(tx, { userId: "test-user-1", id, text: "I am enough" });
      const again = await addAffirmation(tx, { userId: "test-user-1", id, text: "I am enough" });

      expect(again.id).toBe(first.id);
      expect(await listAffirmations(tx, "test-user-1")).toHaveLength(1);
    });
  });
});

describe("listAffirmations", () => {
  it("never returns another user's affirmations", async () => {
    await withRollback(async (tx) => {
      await addAffirmation(tx, { userId: "test-user-1", text: "Mine" });
      await addAffirmation(tx, { userId: "test-user-2", text: "Theirs" });

      const result = await listAffirmations(tx, "test-user-1");

      expect(result.map((a) => a.text)).toEqual(["Mine"]);
    });
  });
});

describe("getRandomAffirmation", () => {
  it("returns null when the pool is empty", async () => {
    await withRollback(async (tx) => {
      const result = await getRandomAffirmation(tx, "test-user-1");
      expect(result).toBeNull();
    });
  });

  it("returns one of the user's own affirmations", async () => {
    await withRollback(async (tx) => {
      await addAffirmation(tx, { userId: "test-user-1", text: "A" });
      await addAffirmation(tx, { userId: "test-user-1", text: "B" });

      const result = await getRandomAffirmation(tx, "test-user-1");

      expect(["A", "B"]).toContain(result?.text);
    });
  });
});

describe("deleteAffirmation", () => {
  it("deletes the affirmation", async () => {
    await withRollback(async (tx) => {
      const affirmation = await addAffirmation(tx, { userId: "test-user-1", text: "A" });

      await deleteAffirmation(tx, { userId: "test-user-1", affirmationId: affirmation.id });

      const result = await listAffirmations(tx, "test-user-1");
      expect(result).toEqual([]);
    });
  });

  it("returns null when the affirmation doesn't belong to the user", async () => {
    await withRollback(async (tx) => {
      const affirmation = await addAffirmation(tx, { userId: "test-user-2", text: "Theirs" });

      const result = await deleteAffirmation(tx, {
        userId: "test-user-1",
        affirmationId: affirmation.id,
      });

      expect(result).toBeNull();
    });
  });
});

describe("updateAffirmationText", () => {
  it("changes the affirmation's text", async () => {
    await withRollback(async (tx) => {
      const affirmation = await addAffirmation(tx, { userId: "test-user-1", text: "I am ok" });

      await updateAffirmationText(tx, {
        userId: "test-user-1",
        affirmationId: affirmation.id,
        text: "I am enough",
      });

      const result = await listAffirmations(tx, "test-user-1");
      expect(result.map((a) => a.text)).toEqual(["I am enough"]);
    });
  });

  it("leaves another user's affirmation alone", async () => {
    await withRollback(async (tx) => {
      const affirmation = await addAffirmation(tx, { userId: "test-user-2", text: "Theirs" });

      const result = await updateAffirmationText(tx, {
        userId: "test-user-1",
        affirmationId: affirmation.id,
        text: "Mine now",
      });

      expect(result).toBeNull();
      const theirs = await listAffirmations(tx, "test-user-2");
      expect(theirs.map((a) => a.text)).toEqual(["Theirs"]);
    });
  });
});

describe("setTodayAffirmation / getTodayAffirmation", () => {
  const NOV_18 = new Date("2026-11-18T00:00:00Z");

  it("returns null when there's no override and no pool", async () => {
    await withRollback(async (tx) => {
      const result = await getTodayAffirmation(tx, "test-user-1");
      expect(result).toBeNull();
    });
  });

  it("falls back to a pool pick when no override is set", async () => {
    await withRollback(async (tx) => {
      await addAffirmation(tx, { userId: "test-user-1", text: "A" });

      const result = await getTodayAffirmation(tx, "test-user-1");

      expect(result?.text).toBe("A");
      expect(result?.isOverride).toBe(false);
      expect(result?.keepUntil).toBeNull();
    });
  });

  it("keeps the same pool pick all day, counting the day in the user's time zone", async () => {
    await withRollback(async (tx) => {
      for (const text of ["A", "B", "C", "D", "E", "F", "G"]) {
        await addAffirmation(tx, { userId: "test-user-1", text });
      }
      // 10am and 10pm on Nov 18 in New York (the second is already Nov 19 in UTC).
      const morning = new Date("2026-11-18T15:00:00Z");
      const evening = new Date("2026-11-19T03:00:00Z");

      const first = await getTodayAffirmation(tx, "test-user-1", "America/New_York", morning);
      for (const now of [morning, evening, morning, evening, evening]) {
        const again = await getTodayAffirmation(tx, "test-user-1", "America/New_York", now);
        expect(again?.text).toBe(first?.text);
      }
    });
  });

  it("picks again on other days", async () => {
    await withRollback(async (tx) => {
      for (const text of ["A", "B", "C", "D", "E", "F", "G"]) {
        await addAffirmation(tx, { userId: "test-user-1", text });
      }

      const picks = new Set<string | undefined>();
      for (let day = 1; day <= 14; day++) {
        const now = new Date(Date.UTC(2026, 10, day, 12));
        picks.add((await getTodayAffirmation(tx, "test-user-1", "UTC", now))?.text);
      }
      expect(picks.size).toBeGreaterThan(1);
    });
  });

  it("returns the override without saving it to the permanent pool", async () => {
    await withRollback(async (tx) => {
      await setTodayAffirmation(tx, {
        userId: "test-user-1",
        text: "Be gentle with yourself",
        keepUntil: NOV_18,
      });

      const result = await getTodayAffirmation(
        tx,
        "test-user-1",
        "UTC",
        new Date("2026-11-18T12:00:00Z"),
      );
      const pool = await listAffirmations(tx, "test-user-1");

      expect(result).toEqual({
        text: "Be gentle with yourself",
        isOverride: true,
        keepUntil: NOV_18,
      });
      expect(pool).toEqual([]);
    });
  });

  it("replaces a previous override when set again", async () => {
    await withRollback(async (tx) => {
      await setTodayAffirmation(tx, { userId: "test-user-1", text: "First", keepUntil: null });
      await setTodayAffirmation(tx, { userId: "test-user-1", text: "Second", keepUntil: null });

      const result = await getTodayAffirmation(tx, "test-user-1");

      expect(result?.text).toBe("Second");
    });
  });

  it("keeps an override with no end date until it's changed", async () => {
    await withRollback(async (tx) => {
      await addAffirmation(tx, { userId: "test-user-1", text: "Pool pick" });
      await setTodayAffirmation(tx, { userId: "test-user-1", text: "Forever", keepUntil: null });

      const result = await getTodayAffirmation(
        tx,
        "test-user-1",
        "UTC",
        new Date("2030-01-01T12:00:00Z"),
      );

      expect(result?.text).toBe("Forever");
    });
  });

  it("falls back to the pool the day after the override's last day", async () => {
    await withRollback(async (tx) => {
      await addAffirmation(tx, { userId: "test-user-1", text: "Pool pick" });
      await setTodayAffirmation(tx, { userId: "test-user-1", text: "Old", keepUntil: NOV_18 });

      const result = await getTodayAffirmation(
        tx,
        "test-user-1",
        "UTC",
        new Date("2026-11-19T12:00:00Z"),
      );

      expect(result?.text).toBe("Pool pick");
      expect(result?.isOverride).toBe(false);
    });
  });

  it("keeps the override through its last day in the user's time zone", async () => {
    await withRollback(async (tx) => {
      await addAffirmation(tx, { userId: "test-user-1", text: "Pool pick" });
      await setTodayAffirmation(tx, { userId: "test-user-1", text: "Mine", keepUntil: NOV_18 });

      const result = await getTodayAffirmation(
        tx,
        "test-user-1",
        "America/New_York",
        new Date("2026-11-19T03:00:00Z"), // 10pm Nov 18 in New York
      );

      expect(result?.text).toBe("Mine");
    });
  });
});

describe("getPinnedAffirmation", () => {
  it("gives the pinned one through its last day, and nothing after", async () => {
    await withRollback(async (tx) => {
      const lastDay = new Date("2026-12-10T00:00:00Z");
      await setTodayAffirmation(tx, { userId: "test-user-1", text: "I can rest", keepUntil: lastDay });

      expect(await getPinnedAffirmation(tx, "test-user-1", "UTC", new Date("2026-12-10T22:00:00Z"))).toEqual({
        text: "I can rest",
        keepUntil: lastDay,
      });
      expect(await getPinnedAffirmation(tx, "test-user-1", "UTC", new Date("2026-12-11T01:00:00Z"))).toBeNull();
    });
  });
});

describe("dailyAffirmationPick", () => {
  const list = [
    { id: "c", text: "Three" },
    { id: "a", text: "One" },
    { id: "b", text: "Two" },
  ];

  it("picks the same one all day, whatever order the list comes in", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    const pick = dailyAffirmationPick(list, "user-1", "UTC", now);

    expect(dailyAffirmationPick([...list].reverse(), "user-1", "UTC", now)).toEqual(pick);
    expect(dailyAffirmationPick(list, "user-1", "UTC", new Date("2026-12-10T23:00:00Z"))).toEqual(pick);
  });

  it("has nothing to pick from an empty list", () => {
    expect(dailyAffirmationPick([], "user-1", "UTC")).toBeNull();
  });
});

describe("clearTodayAffirmation", () => {
  it("ends the override so the pool is used again", async () => {
    await withRollback(async (tx) => {
      await addAffirmation(tx, { userId: "test-user-1", text: "Pool pick" });
      await setTodayAffirmation(tx, { userId: "test-user-1", text: "Pinned", keepUntil: null });

      await clearTodayAffirmation(tx, "test-user-1");

      const result = await getTodayAffirmation(tx, "test-user-1");
      expect(result?.text).toBe("Pool pick");
    });
  });

  it("does nothing when no override is set", async () => {
    await withRollback(async (tx) => {
      await expect(clearTodayAffirmation(tx, "test-user-1")).resolves.not.toThrow();
    });
  });
});

describe("keepAffirmationUntil", () => {
  const now = new Date("2026-11-19T03:00:00Z"); // 10pm Nov 18 in New York

  it("ends today for 'today', counting the day in the user's time zone", () => {
    expect(keepAffirmationUntil("today", "America/New_York", now)).toEqual(
      new Date("2026-11-18T00:00:00Z"),
    );
  });

  it("covers seven days, today included, for 'week'", () => {
    expect(keepAffirmationUntil("week", "America/New_York", now)).toEqual(
      new Date("2026-11-24T00:00:00Z"),
    );
  });

  it("ends the day before the same date next month for 'month'", () => {
    expect(keepAffirmationUntil("month", "America/New_York", now)).toEqual(
      new Date("2026-12-17T00:00:00Z"),
    );
  });

  it("has no end date for 'forever'", () => {
    expect(keepAffirmationUntil("forever", "America/New_York", now)).toBeNull();
  });
});

describe("pinnedAffirmationLabel", () => {
  const now = new Date("2026-11-19T03:00:00Z"); // 10pm Nov 18 in New York

  it("says 'for today' when the pin ends today in the user's time zone", () => {
    expect(
      pinnedAffirmationLabel(new Date("2026-11-18T00:00:00Z"), "America/New_York", now),
    ).toBe("Pinned for today");
  });

  it("names the last day of a longer pin", () => {
    expect(
      pinnedAffirmationLabel(new Date("2026-11-24T00:00:00Z"), "America/New_York", now),
    ).toBe("Pinned through Nov 24");
  });

  it("is just 'Pinned' with no end date", () => {
    expect(pinnedAffirmationLabel(null, "America/New_York", now)).toBe("Pinned");
  });
});
