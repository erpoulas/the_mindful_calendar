import type { z } from "zod";
import type { CreateCalendarEventSchema } from "./calendar-event-schemas";
import { createCalendarEvent, updateCalendarEvent } from "./calendar-events";
import type { DbClient } from "./db";
import { checkOffScheduledPostIt } from "./post-its";
import { getUserTimezoneWithFallback } from "./user-settings";
import { convertWallClock } from "./wall-clock";

/** The event form's fields, checked by CreateCalendarEventSchema (times as "2026-12-09T09:00:00Z"). */
export type CalendarEventInput = z.output<typeof CreateCalendarEventSchema>;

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

/**
 * The form's times are read on the clock of the zone picked in the form;
 * the calendar stores them on the user's main zone's clock. So 9:00am
 * entered as Chicago time is saved as 8:00am for a Denver user. The picked
 * zone is remembered only when it differs from the main one. All-day
 * events are just dates, so they're never shifted.
 */
async function toStoredEventDetails(client: DbClient, userId: string, input: CalendarEventInput) {
  const mainTimeZone = await getUserTimezoneWithFallback(client, userId);
  const eventTimeZone = input.isAllDay ? mainTimeZone : (input.timeZone ?? mainTimeZone);
  const toMainZone = (value?: string) =>
    value ? convertWallClock(new Date(value), eventTimeZone, mainTimeZone) : undefined;

  return {
    title: input.title,
    startAt: toMainZone(input.startAt),
    endAt: toMainZone(input.endAt),
    timeZone: eventTimeZone === mainTimeZone ? undefined : eventTimeZone,
    isAllDay: input.isAllDay,
    location: input.location,
    notes: input.notes,
    projectId: input.projectId,
    intentionIds: input.intentionIds,
  };
}
