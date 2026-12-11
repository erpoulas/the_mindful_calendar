import { getPinnedAffirmation } from "./affirmations";
import { db } from "./db";
import { storedAffirmations, storedTimezone } from "./stored-reads";

/** What the Affirmations popup and sidebar card show, as kept in the browser's store. */
export type AffirmationsBoard = {
  items: { id: string; text: string }[];
  /** Shown instead of the daily pick while it lasts (keepUntil is its last day). */
  pinned: { text: string; keepUntil: Date | null } | null;
  /** The zone "today" is read in, so the browser can work out how long a pin lasts. */
  timeZone: string;
  /** Seeds today's pick from the list, so the browser picks the same one the server would (dailyAffirmationPick). */
  userId: string;
};

/** The stored list, plus what's pinned, worked out fresh (see stored-reads.ts). */
export async function readAffirmationsBoard(userId: string, knownTimeZone?: string): Promise<AffirmationsBoard> {
  const [affirmations, timeZone] = await Promise.all([
    storedAffirmations(userId),
    knownTimeZone ?? storedTimezone(userId),
  ]);
  return {
    items: affirmations.map(({ id, text }) => ({ id, text })),
    pinned: await getPinnedAffirmation(db, userId, timeZone),
    timeZone,
    userId,
  };
}
