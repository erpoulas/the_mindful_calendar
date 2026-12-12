import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { UpdateTimezoneSchema } from "@/lib/user-settings-schemas";
import { setUserTimezone } from "@/lib/user-settings";

/** The user's main time zone; events are drawn in it, so they're forgotten too. */
export const PUT = apiRoute({
  input: UpdateTimezoneSchema,
  forgets: ["settings", "events"],
  handle: async ({ userId, input: { timezone } }) => {
    await setUserTimezone(db, { userId, timezone });
    return null;
  },
});
