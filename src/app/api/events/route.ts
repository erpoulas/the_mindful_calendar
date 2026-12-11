import { apiRoute } from "@/lib/api-route";
import { CalendarEventRangeSchema, NewCalendarEventSchema } from "@/lib/calendar-event-schemas";
import { saveNewCalendarEvent } from "@/lib/calendar-event-saves";
import { db } from "@/lib/db";
import { storedCalendarEvents } from "@/lib/stored-reads";

/** The events from ?start= up to ?end= (ISO times), for the calendar's store. */
export const GET = apiRoute({
  input: CalendarEventRangeSchema,
  handle: ({ userId, input }) => storedCalendarEvents(userId, input.start, input.end),
});

/** A new event from the event form, or a post-it dropped on the calendar. */
export const POST = apiRoute({
  input: NewCalendarEventSchema,
  forgets: ["events", "postIts", "quickLists"],
  handle: ({ userId, input: { id, postItId, ...input } }) =>
    saveNewCalendarEvent(db, { userId, id, postItId, input }),
});
