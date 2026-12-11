import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { MoveCalendarEventSchema } from "@/lib/calendar-event-schemas";
import { moveCalendarEvent } from "@/lib/calendar-events";
import { db } from "@/lib/db";

/** A drag on the calendar: moves the event, leaving its other details alone. */
export const PATCH = apiRoute({
  input: MoveCalendarEventSchema.extend({ eventId: z.string().min(1) }),
  forgets: ["events"],
  handle: async ({ userId, input }) => orNotFound(await moveCalendarEvent(db, { userId, ...input }), "That event"),
});
