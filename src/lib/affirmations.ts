import type { DbClient } from "./db";
import type { KeepAffirmationFor } from "./affirmation-schemas";
import { toWallClockDate } from "./wall-clock";

/**
 * Adds to the user's list. With an id made by the browser, saving it again
 * (a retry after a dropped connection) returns the first copy.
 */
export async function addAffirmation(
  client: DbClient,
  data: { userId: string; text: string; id?: string },
) {
  if (data.id) {
    const existing = await client.affirmation.findFirst({ where: { id: data.id, userId: data.userId } });
    if (existing) return existing;
  }
  return client.affirmation.create({ data });
}

export async function listAffirmations(client: DbClient, userId: string) {
  return client.affirmation.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
}

export async function getRandomAffirmation(client: DbClient, userId: string) {
  const affirmations = await client.affirmation.findMany({ where: { userId } });
  if (affirmations.length === 0) return null;

  return affirmations[Math.floor(Math.random() * affirmations.length)];
}

export async function deleteAffirmation(
  client: DbClient,
  params: { userId: string; affirmationId: string },
) {
  const affirmation = await client.affirmation.findFirst({
    where: { id: params.affirmationId, userId: params.userId },
  });
  if (!affirmation) return null;

  await client.affirmation.delete({ where: { id: affirmation.id } });
  return affirmation;
}

/** Changes one of the user's own affirmations; null if it isn't theirs. */
export async function updateAffirmationText(
  client: DbClient,
  params: { userId: string; affirmationId: string; text: string },
) {
  const affirmation = await client.affirmation.findFirst({
    where: { id: params.affirmationId, userId: params.userId },
  });
  if (!affirmation) return null;

  return client.affirmation.update({ where: { id: affirmation.id }, data: { text: params.text } });
}

export async function setTodayAffirmation(
  client: DbClient,
  params: { userId: string; text: string; keepUntil: Date | null },
) {
  const { userId, text, keepUntil } = params;
  return client.todayAffirmation.upsert({
    where: { userId },
    create: { userId, text, keepUntil },
    update: { text, keepUntil, setAt: new Date() },
  });
}

export async function clearTodayAffirmation(client: DbClient, userId: string) {
  await client.todayAffirmation.deleteMany({ where: { userId } });
}

/** Today's calendar day in `timeZone`, as midnight UTC (how keepUntil is stored). */
function todayIn(timeZone: string, now: Date) {
  const wallClock = toWallClockDate(now, timeZone);
  return new Date(
    Date.UTC(wallClock.getUTCFullYear(), wallClock.getUTCMonth(), wallClock.getUTCDate()),
  );
}

/** How long a kept affirmation stays, e.g. "Pinned through Nov 24". keepUntil is its last day. */
export function pinnedAffirmationLabel(keepUntil: Date | null, timeZone: string, now = new Date()) {
  if (!keepUntil) return "Pinned";
  if (keepUntil.getTime() === todayIn(timeZone, now).getTime()) return "Pinned for today";
  // Stored as midnight UTC, so read the day in UTC.
  const day = keepUntil.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return `Pinned through ${day}`;
}

/** The last day an affirmation kept for `choice` shows; null keeps it until changed. */
export function keepAffirmationUntil(
  choice: KeepAffirmationFor,
  timeZone: string,
  now = new Date(),
): Date | null {
  const lastDay = todayIn(timeZone, now);
  if (choice === "forever") return null;
  if (choice === "week") lastDay.setUTCDate(lastDay.getUTCDate() + 6);
  if (choice === "month") {
    lastDay.setUTCMonth(lastDay.getUTCMonth() + 1);
    lastDay.setUTCDate(lastDay.getUTCDate() - 1);
  }
  return lastDay;
}

/**
 * Today's pick from the list: the same all day (so every screen agrees),
 * a different one most days. Adding or removing one can change it.
 */
async function getDailyAffirmation(client: DbClient, userId: string, day: Date) {
  // Ordered by id so every read sees the list in the same order.
  const affirmations = await client.affirmation.findMany({ where: { userId }, orderBy: { id: "asc" } });
  if (affirmations.length === 0) return null;
  const seed = `${userId}:${day.toISOString().slice(0, 10)}`;
  return affirmations[hashText(seed) % affirmations.length];
}

/** A quick, steady number from text (FNV-1a), so the same day gives the same pick. */
function hashText(text: string) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** The big one at the top of the card: pinned (isOverride) or today's pick from the list. */
export type TodayAffirmation = { text: string; isOverride: boolean; keepUntil: Date | null };

export async function getTodayAffirmation(
  client: DbClient,
  userId: string,
  timeZone = "UTC",
  now = new Date(),
): Promise<TodayAffirmation | null> {
  const override = await client.todayAffirmation.findUnique({ where: { userId } });
  if (override && (override.keepUntil === null || override.keepUntil >= todayIn(timeZone, now))) {
    return { text: override.text, isOverride: true, keepUntil: override.keepUntil };
  }

  const picked = await getDailyAffirmation(client, userId, todayIn(timeZone, now));
  return picked ? { text: picked.text, isOverride: false, keepUntil: null } : null;
}
