import { SetTodayAffirmationSchema } from "@/lib/affirmation-schemas";
import { clearTodayAffirmation, keepAffirmationUntil, setTodayAffirmation, type TodayAffirmation } from "@/lib/affirmations";
import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { storedTimezone } from "@/lib/stored-reads";

/** Pins an affirmation in place of the daily pick, for as long as chosen. */
export const PUT = apiRoute({
  input: SetTodayAffirmationSchema,
  forgets: ["affirmations"],
  handle: async ({ userId, input: { text, keepFor } }): Promise<TodayAffirmation> => {
    const keepUntil = keepAffirmationUntil(keepFor, await storedTimezone(userId));
    await setTodayAffirmation(db, { userId, text, keepUntil });
    return { text, isOverride: true, keepUntil };
  },
});

/** Unpins, going back to the daily pick. */
export const DELETE = apiRoute({
  forgets: ["affirmations"],
  handle: async ({ userId }) => {
    await clearTodayAffirmation(db, userId);
    return null;
  },
});
