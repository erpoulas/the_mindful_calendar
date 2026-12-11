import { SetTodayAffirmationSchema } from "@/lib/affirmation-schemas";
import { keepAffirmationUntil, setTodayAffirmation } from "@/lib/affirmations";
import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { storedTimezone } from "@/lib/stored-reads";

/** Shows an affirmation in place of the daily pick: just today, or every day while pinned. */
export const PUT = apiRoute({
  input: SetTodayAffirmationSchema,
  forgets: ["affirmations"],
  handle: async ({ userId, input: { text, pinned } }) => {
    const keepUntil = keepAffirmationUntil(pinned, await storedTimezone(userId));
    await setTodayAffirmation(db, { userId, text, keepUntil });
    return { text, keepUntil };
  },
});
