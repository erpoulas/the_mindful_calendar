import { z } from "zod";
import { apiRoute, orNotFound } from "@/lib/api-route";
import { CreateCalendarEventSchema } from "@/lib/calendar-event-schemas";
import { saveCalendarEventEdit } from "@/lib/calendar-event-saves";
import { deleteCalendarEvent } from "@/lib/calendar-events";
import { db } from "@/lib/db";

const EventIdSchema = z.object({ eventId: z.string().min(1) });

/** Saves the event form's edits. */
export const PATCH = apiRoute({
  input: CreateCalendarEventSchema.and(EventIdSchema),
  forgets: ["events"],
  handle: async ({ userId, input: { eventId, ...input } }) =>
    orNotFound(await saveCalendarEventEdit(db, { userId, eventId, input }), "That event"),
});

/** Deletes the event, and with it any journal entry written on it. */
export const DELETE = apiRoute({
  input: EventIdSchema,
  forgets: ["events", "journals"],
  handle: async ({ userId, input: { eventId } }) =>
    orNotFound(await deleteCalendarEvent(db, { userId, eventId }), "That event"),
});
