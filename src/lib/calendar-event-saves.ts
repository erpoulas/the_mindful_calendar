import { storedEventTimes, type CalendarEventInput } from "./calendar-event-form";
import { createCalendarEvent, updateCalendarEvent } from "./calendar-events";
import type { DbClient } from "./db";
import { checkOffScheduledPostIt } from "./post-its";
import { getUserTimezoneWithFallback } from "./user-settings";

export type { CalendarEventInput };

/**
 * Creates an event from the form. With an id made by the browser, saving it
 * again (a retry after a dropped connection) returns the first copy instead
 * of making a second one. A post-it dropped on the calendar leaves the board.
 */
export async function saveNewCalendarEvent(
  client: DbClient,
  params: { userId: string; id?: string; input: CalendarEventInput; postItId?: string },
) {
  const { userId, id, input } = params;
  if (id) {
    const existing = await client.calendarEvent.findFirst({ where: { id, userId }, include: { intentions: true } });
    if (existing) return existing;
  }

  const event = await createCalendarEvent(client, {
    id,
    userId,
    ...(await toStoredEventDetails(client, userId, input)),
  });
  if (params.postItId) await checkOffScheduledPostIt(client, { userId, postItId: params.postItId });
  return event;
}

/** Replaces an event's details from the form; null if it isn't this user's. */
export async function saveCalendarEventEdit(
  client: DbClient,
  params: { userId: string; eventId: string; input: CalendarEventInput },
) {
  const { userId, eventId, input } = params;
  return updateCalendarEvent(client, { userId, eventId, ...(await toStoredEventDetails(client, userId, input)) });
}

/** The form's fields as stored: times on the user's main zone's clock (see storedEventTimes). */
async function toStoredEventDetails(client: DbClient, userId: string, input: CalendarEventInput) {
  return {
    title: input.title,
    ...storedEventTimes(input, await getUserTimezoneWithFallback(client, userId)),
    isAllDay: input.isAllDay,
    location: input.location,
    notes: input.notes,
    projectId: input.projectId,
    intentionIds: input.intentionIds,
  };
}
