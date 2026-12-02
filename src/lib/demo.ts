import type { DbClient } from "./db";
import { setTodayAffirmation, addAffirmation } from "./affirmations";
import { getWeekRange } from "./calendar-week";
import { createCalendarEvent } from "./calendar-events";
import { addDopamineMenuItem } from "./dopamine-menu";
import { createIntention } from "./intentions";
import {
  addJournalPrompt,
  createJournal,
  createJournalEntry,
} from "./journals";
import { createPostIt } from "./post-its";
import { createProject } from "./projects";
import {
  addQuickListItem,
  createQuickList,
  toggleQuickListItem,
} from "./quick-lists";
import { setUserTimezone } from "./user-settings";
import { toWallClockDate } from "./wall-clock";

// The /demo page gives each visitor their own throwaway account (a Supabase
// anonymous sign-in), filled with the sample data below so the app looks
// lived-in, and clears out demo accounts once they're a day old.

/** How long a demo account lives before it's cleaned up. */
export const DEMO_ACCOUNT_LIFETIME_MS = 24 * 60 * 60 * 1000;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * Fills a new demo account with a week of sample life: intentions,
 * projects, this week's events, journal entries, quick lists, post-its,
 * the dopamine menu and affirmations. Times are set around `now` in the
 * visitor's own time zone, so the events land in the week they're looking at.
 */
export async function seedDemoAccount(
  client: DbClient,
  params: { userId: string; timeZone: string; now: Date },
) {
  const { userId, timeZone } = params;
  await setUserTimezone(client, { userId, timezone: timeZone });

  // Event times are wall-clock times in UTC fields (see AGENTS.md).
  const today = toWallClockDate(params.now, timeZone);
  const todayMidnight = new Date(
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
  );
  const weekStart = getWeekRange(today).start;
  /** A wall-clock time `dayOffset` days into this week, at hour:minute. */
  const thisWeek = (dayOffset: number, hour: number, minute = 0) =>
    new Date(
      weekStart.getTime() + dayOffset * DAY + hour * HOUR + minute * 60 * 1000,
    );

  // One at a time: their order sets event colours, so every demo looks the same.
  const health = await createIntention(client, { userId, name: "Health", color: "sage" });
  const family = await createIntention(client, { userId, name: "Family", color: "flamingo" });
  const creativity = await createIntention(client, { userId, name: "Creativity", color: "grape" });
  const learning = await createIntention(client, { userId, name: "Learning", color: "peacock" });

  // The rest doesn't depend on each other, so each part runs side by side
  // (one after another inside a test's transaction). Each part keeps its
  // own steps in order: post-its, for one, number themselves as they go.
  await Promise.all([
    seedProjectsAndEvents(),
    seedJournal(),
    seedListsAndPostIts(),
    seedMenuAndAffirmations(),
  ]);

  async function seedProjectsAndEvents() {
    const fiveK = await createProject(client, {
      userId,
      title: "Run a 5K",
      endGoal: "Run 5 kilometres without stopping",
      intentionIds: [health.id],
      dueDate: new Date(todayMidnight.getTime() + 40 * DAY),
      starterTasks: [
        "Buy running shoes",
        "Run 1K three times",
        "Run 3K",
        "Sign up for a race",
      ],
    });
    const album = await createProject(client, {
      userId,
      title: "Family photo album",
      endGoal: "A printed album of this year for Grandma",
      intentionIds: [family.id, creativity.id],
      dueDate: new Date(todayMidnight.getTime() + 24 * DAY),
      starterTasks: [
        "Gather everyone's photos",
        "Pick the best 40",
        "Design the pages",
        "Order the print",
      ],
    });
    await client.projectTask.updateMany({
      where: { projectId: fiveK.id, order: { in: [0, 1] } },
      data: { done: true, completedAt: params.now },
    });
    await client.projectTask.updateMany({
      where: { projectId: album.id, order: 0 },
      data: { done: true, completedAt: params.now },
    });

    const events: {
      title: string;
      day: number;
      from: [number, number?];
      hours: number;
      intentions: string[];
      projectId?: string;
    }[] = [
      {
        title: "Morning run",
        day: 0,
        from: [7],
        hours: 0.75,
        intentions: [health.id],
        projectId: fiveK.id,
      },
      {
        title: "Pottery class",
        day: 1,
        from: [18],
        hours: 1.5,
        intentions: [creativity.id],
      },
      {
        title: "Call Grandma",
        day: 2,
        from: [12, 30],
        hours: 0.5,
        intentions: [family.id],
      },
      {
        title: "Morning run",
        day: 3,
        from: [7],
        hours: 0.75,
        intentions: [health.id],
        projectId: fiveK.id,
      },
      {
        title: "Spanish lesson",
        day: 3,
        from: [17],
        hours: 1,
        intentions: [learning.id],
      },
      {
        title: "Family dinner",
        day: 4,
        from: [19],
        hours: 2,
        intentions: [family.id],
      },
      {
        title: "Sort photos for the album",
        day: 5,
        from: [10],
        hours: 1.5,
        intentions: [family.id, creativity.id],
        projectId: album.id,
      },
      {
        title: "Long walk",
        day: 6,
        from: [9, 30],
        hours: 1,
        intentions: [health.id],
      },
      {
        title: "Spanish practice",
        day: 6,
        from: [16],
        hours: 0.5,
        intentions: [learning.id],
      },
    ];
    await Promise.all(
      events.map((event) => {
        const startAt = thisWeek(event.day, event.from[0], event.from[1]);
        return createCalendarEvent(client, {
          userId,
          title: event.title,
          startAt,
          endAt: new Date(startAt.getTime() + event.hours * HOUR),
          intentionIds: event.intentions,
          projectId: event.projectId,
        });
      }),
    );
  }

  async function seedJournal() {
    const journal = await createJournal(client, {
      userId,
      name: "Daily journal",
    });
    for (const prompt of [
      "What made you smile today?",
      "What's one thing you're grateful for?",
      "What would make tomorrow great?",
    ]) {
      await addJournalPrompt(client, {
        userId,
        journalId: journal.id,
        text: prompt,
      });
    }
    // Written on the last two evenings, so they're always in the past.
    await createJournalEntry(client, {
      userId,
      journalId: journal.id,
      promptText: "What made you smile today?",
      content:
        "Grandma laughed so hard at the old beach photos. Can't wait to put them in the album.",
      startAt: new Date(todayMidnight.getTime() - 2 * DAY + 21 * HOUR),
    });
    await createJournalEntry(client, {
      userId,
      journalId: journal.id,
      promptText: "What's one thing you're grateful for?",
      content: "My legs! Ran a whole kilometre without stopping this morning.",
      startAt: new Date(todayMidnight.getTime() - 1 * DAY + 21 * HOUR),
    });
  }

  async function seedListsAndPostIts() {
    const groceries = await createQuickList(client, {
      userId,
      name: "Groceries",
    });
    for (const text of ["Oat milk", "Spinach", "Blueberries", "Pasta"]) {
      await addQuickListItem(client, {
        userId,
        quickListId: groceries.id,
        text,
      });
    }
    const blueberries = await client.quickListItem.findFirst({
      where: { quickListId: groceries.id, text: "Blueberries" },
    });
    if (blueberries)
      await toggleQuickListItem(client, { userId, itemId: blueberries.id });
    const weekend = await createQuickList(client, {
      userId,
      name: "Weekend ideas",
    });
    for (const text of [
      "Farmers market",
      "Try the new bakery",
      "Picnic if it's sunny",
    ]) {
      await addQuickListItem(client, { userId, quickListId: weekend.id, text });
    }

    // Each post-it also lands on the Post-its quick list.
    for (const text of [
      "Book the dentist",
      "Return library books",
      "Plan Mom's birthday",
    ]) {
      await createPostIt(client, { userId, text });
    }
  }

  async function seedMenuAndAffirmations() {
    const menu = [
      { text: "Make a cup of tea", course: "APPETIZER" },
      { text: "Dance to one song", course: "APPETIZER" },
      { text: "Bake something new", course: "ENTREE" },
      { text: "Podcast while tidying", course: "SIDE" },
      { text: "One episode of a show", course: "DESSERT" },
      { text: "Day trip to the coast", course: "SPECIAL" },
    ] as const;
    for (const item of menu) {
      await addDopamineMenuItem(client, { userId, ...item });
    }

    for (const text of [
      "Small steps still count.",
      "I'm allowed to go slowly.",
      "Rest is part of the plan.",
    ]) {
      await addAffirmation(client, { userId, text });
    }
    await setTodayAffirmation(client, {
      userId,
      text: "Small steps still count.",
      keepUntil: null,
    });
  }
}

/**
 * The demo accounts created before `createdBefore`. Supabase marks
 * anonymous sign-ins (and only those) with is_anonymous; one that was
 * later turned into a real account loses the mark.
 */
export async function listExpiredDemoUserIds(
  client: DbClient,
  createdBefore: Date,
  limit = 50,
) {
  const rows = await client.$queryRaw<{ id: string }[]>`
    SELECT id::text AS id FROM auth.users
    WHERE is_anonymous = true AND created_at < ${createdBefore}
    ORDER BY created_at
    LIMIT ${limit}`;
  return rows.map((row) => row.id);
}

/**
 * Deletes everything these users saved. Every other table hangs off one of
 * these and goes with it (onDelete: Cascade or SetNull).
 */
export async function deleteUsersData(client: DbClient, userIds: string[]) {
  const where = { userId: { in: userIds } };
  await client.journalEntry.deleteMany({ where });
  await client.calendarEvent.deleteMany({ where });
  await client.googleEventDeletion.deleteMany({ where });
  await client.journalSchedule.deleteMany({ where });
  await client.journal.deleteMany({ where });
  await client.project.deleteMany({ where });
  await client.workoutRoutine.deleteMany({ where });
  await client.exercise.deleteMany({ where });
  await client.savedMeal.deleteMany({ where });
  await client.dopamineMenuItem.deleteMany({ where });
  await client.quickList.deleteMany({ where });
  await client.postIt.deleteMany({ where });
  await client.intention.deleteMany({ where });
  await client.affirmation.deleteMany({ where });
  await client.todayAffirmation.deleteMany({ where });
  await client.dashboardPreferences.deleteMany({ where });
  await client.userSettings.deleteMany({ where });
  await client.googleConnection.deleteMany({ where });
}

/**
 * Deletes demo accounts older than DEMO_ACCOUNT_LIFETIME_MS: their data,
 * then their sign-in. A batch at a time, so starting a demo stays quick.
 * Returns how many were deleted.
 */
export async function deleteExpiredDemoAccounts(client: DbClient, now: Date) {
  const userIds = await listExpiredDemoUserIds(
    client,
    new Date(now.getTime() - DEMO_ACCOUNT_LIFETIME_MS),
  );
  await deleteDemoAccounts(client, userIds);
  return userIds.length;
}

/**
 * Deletes these demo accounts' data and sign-ins, e.g. the one a visitor
 * leaves by starting the demo over. Real accounts are never touched: an id
 * that isn't a demo sign-in is skipped.
 */
export async function deleteDemoAccounts(client: DbClient, userIds: string[]) {
  if (userIds.length === 0) return;
  const demoIds = (
    await client.$queryRaw<{ id: string }[]>`
      SELECT id::text AS id FROM auth.users WHERE is_anonymous = true AND id = ANY(${userIds}::uuid[])`
  ).map((row) => row.id);
  if (demoIds.length === 0) return;

  await deleteUsersData(client, demoIds);
  await client.$executeRaw`
    DELETE FROM auth.users WHERE is_anonymous = true AND id = ANY(${demoIds}::uuid[])`;
}
