import { apiRoute } from "@/lib/api-route";
import { db } from "@/lib/db";
import { UpdateCalendarDisplaySchema } from "@/lib/user-settings-schemas";
import { setCalendarDisplaySettings } from "@/lib/user-settings";

/** The week view's extra time zones and 12- or 24-hour clock. */
export const PUT = apiRoute({
  input: UpdateCalendarDisplaySchema,
  forgets: ["settings"],
  handle: async ({ userId, input }) => {
    await setCalendarDisplaySettings(db, { userId, ...input });
    return null;
  },
});
