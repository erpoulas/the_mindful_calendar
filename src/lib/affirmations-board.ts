import { getTodayAffirmation, type TodayAffirmation } from "./affirmations";
import { db } from "./db";
import { storedAffirmations, storedTimezone } from "./stored-reads";

/** What the Affirmations popup and sidebar card show, as kept in the browser's store. */
export type AffirmationsBoard = {
  items: { id: string; text: string }[];
  today: TodayAffirmation | null;
  /** The zone "today" is read in, so the browser can work out how long a pin lasts. */
  timeZone: string;
};

/** The stored list, plus today's affirmation picked fresh (picks aren't stored; see stored-reads.ts). */
export async function readAffirmationsBoard(userId: string, knownTimeZone?: string): Promise<AffirmationsBoard> {
  const [affirmations, timeZone] = await Promise.all([
    storedAffirmations(userId),
    knownTimeZone ?? storedTimezone(userId),
  ]);
  return {
    items: affirmations.map(({ id, text }) => ({ id, text })),
    today: await getTodayAffirmation(db, userId, timeZone),
    timeZone,
  };
}
