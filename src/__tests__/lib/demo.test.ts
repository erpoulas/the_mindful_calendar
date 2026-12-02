import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { withRollback } from "@/test/withRollback";
import type { DbClient } from "@/lib/db";
import {
  DEMO_ACCOUNT_LIFETIME_MS,
  deleteDemoAccounts,
  deleteExpiredDemoAccounts,
  deleteUsersData,
  listExpiredDemoUserIds,
  seedDemoAccount,
} from "@/lib/demo";
import { getWeekRange } from "@/lib/calendar-week";
import { createPostIt, listPostIts } from "@/lib/post-its";
import { createIntention } from "@/lib/intentions";

// Wednesday 2 December 2026, 10am in New York.
const now = new Date("2026-12-02T15:00:00Z");
const timeZone = "America/New_York";

async function seed(tx: DbClient, userId = randomUUID()) {
  await seedDemoAccount(tx, { userId, timeZone, now });
  return userId;
}

/** Adds a sign-in to Supabase's own users table, as an anonymous (demo) one or not. */
async function addAuthUser(tx: DbClient, { anonymous, createdAt }: { anonymous: boolean; createdAt: Date }) {
  const id = randomUUID();
  await tx.$executeRaw`
    INSERT INTO auth.users (id, is_anonymous, created_at, updated_at)
    VALUES (${id}::uuid, ${anonymous}, ${createdAt}, ${createdAt})`;
  return id;
}

async function authUserExists(tx: DbClient, id: string) {
  const rows = await tx.$queryRaw<unknown[]>`SELECT 1 FROM auth.users WHERE id = ${id}::uuid`;
  return rows.length > 0;
}

describe("seedDemoAccount", () => {
  it("fills the account with a lived-in week", async () => {
    await withRollback(async (tx) => {
      const userId = await seed(tx);

      expect(await tx.intention.count({ where: { userId } })).toBeGreaterThanOrEqual(4);
      expect(await tx.project.count({ where: { userId } })).toBe(2);
      expect(await tx.journalEntry.count({ where: { userId } })).toBe(2);
      expect(await tx.quickList.count({ where: { userId } })).toBe(3); // two lists and the Post-its list
      expect(await listPostIts(tx, userId)).toHaveLength(3);
      expect(await tx.dopamineMenuItem.count({ where: { userId } })).toBe(6);
      expect(await tx.affirmation.count({ where: { userId } })).toBe(3);
      expect((await tx.userSettings.findUnique({ where: { userId } }))?.timezone).toBe(timeZone);
    });
  });

  it("puts the sample events in the visitor's current week, in their own time zone", async () => {
    await withRollback(async (tx) => {
      const userId = await seed(tx);
      const { start, end } = getWeekRange(new Date("2026-12-02T10:00:00Z")); // 10am wall clock

      const events = await tx.calendarEvent.findMany({
        where: { userId, journalEntry: null },
        orderBy: { startAt: "asc" },
      });
      expect(events.length).toBeGreaterThan(5);
      for (const event of events) {
        expect(event.startAt!.getTime()).toBeGreaterThanOrEqual(start.getTime());
        expect(event.startAt!.getTime()).toBeLessThan(end.getTime());
      }
      // Wall-clock times: Monday's 7am run is stored as 07:00Z.
      expect(events[0]).toMatchObject({ title: "Morning run", startAt: new Date("2026-11-30T07:00:00Z") });
    });
  });

  it("dates the journal entries on the last two evenings", async () => {
    await withRollback(async (tx) => {
      const userId = await seed(tx);

      const entries = await tx.journalEntry.findMany({
        where: { userId },
        include: { event: true },
        orderBy: { event: { startAt: "asc" } },
      });
      expect(entries.map((entry) => entry.event.startAt)).toEqual([
        new Date("2026-11-30T21:00:00Z"),
        new Date("2026-12-01T21:00:00Z"),
      ]);
    });
  });
});

describe("deleteUsersData", () => {
  it("deletes everything the users saved, and nobody else's", async () => {
    await withRollback(async (tx) => {
      const demoUser = await seed(tx);
      const otherUser = "test-user-1";
      await createIntention(tx, { userId: otherUser, name: "Mine" });
      await createPostIt(tx, { userId: otherUser, text: "Keep me" });

      await deleteUsersData(tx, [demoUser]);

      for (const model of [
        tx.intention,
        tx.project,
        tx.calendarEvent,
        tx.journal,
        tx.journalEntry,
        tx.quickList,
        tx.postIt,
        tx.dopamineMenuItem,
        tx.affirmation,
        tx.todayAffirmation,
        tx.userSettings,
      ] as unknown as { count: (args: object) => Promise<number> }[]) {
        expect(await model.count({ where: { userId: demoUser } })).toBe(0);
      }
      expect(await tx.intention.count({ where: { userId: otherUser } })).toBe(1);
      expect(await listPostIts(tx, otherUser)).toHaveLength(1);
    });
  });
});

describe("deleteDemoAccounts", () => {
  it("deletes a demo account straight away, but never a real one", async () => {
    await withRollback(async (tx) => {
      const demo = await addAuthUser(tx, { anonymous: true, createdAt: now });
      await seed(tx, demo);
      const realUser = await addAuthUser(tx, { anonymous: false, createdAt: now });
      await createIntention(tx, { userId: realUser, name: "Mine" });

      await deleteDemoAccounts(tx, [demo, realUser]);

      expect(await authUserExists(tx, demo)).toBe(false);
      expect(await tx.intention.count({ where: { userId: demo } })).toBe(0);
      expect(await authUserExists(tx, realUser)).toBe(true);
      expect(await tx.intention.count({ where: { userId: realUser } })).toBe(1);
    });
  });
});

describe("deleteExpiredDemoAccounts", () => {
  it("lists only demo sign-ins older than a day", async () => {
    await withRollback(async (tx) => {
      const old = new Date(now.getTime() - DEMO_ACCOUNT_LIFETIME_MS - 1000);
      const oldDemo = await addAuthUser(tx, { anonymous: true, createdAt: old });
      const newDemo = await addAuthUser(tx, { anonymous: true, createdAt: now });
      const oldRealUser = await addAuthUser(tx, { anonymous: false, createdAt: old });

      const ids = await listExpiredDemoUserIds(tx, new Date(now.getTime() - DEMO_ACCOUNT_LIFETIME_MS), 1000);

      expect(ids).toContain(oldDemo);
      expect(ids).not.toContain(newDemo);
      expect(ids).not.toContain(oldRealUser);
    });
  });

  it("deletes an expired demo account's data and its sign-in, and leaves the rest", async () => {
    await withRollback(async (tx) => {
      // Older than any real expired demo account, so it's in the first batch.
      const old = new Date("2000-01-01T00:00:00Z");
      const oldDemo = await addAuthUser(tx, { anonymous: true, createdAt: old });
      await seed(tx, oldDemo);
      const newDemo = await addAuthUser(tx, { anonymous: true, createdAt: now });
      await seed(tx, newDemo);
      const oldRealUser = await addAuthUser(tx, { anonymous: false, createdAt: old });

      expect(await deleteExpiredDemoAccounts(tx, now)).toBeGreaterThanOrEqual(1);

      expect(await authUserExists(tx, oldDemo)).toBe(false);
      expect(await tx.intention.count({ where: { userId: oldDemo } })).toBe(0);
      expect(await authUserExists(tx, newDemo)).toBe(true);
      expect(await tx.intention.count({ where: { userId: newDemo } })).toBeGreaterThan(0);
      expect(await authUserExists(tx, oldRealUser)).toBe(true);
    });
  });
});
