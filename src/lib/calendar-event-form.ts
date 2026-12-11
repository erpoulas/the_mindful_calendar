import type { z } from "zod";
import { CreateCalendarEventSchema } from "./calendar-event-schemas";
import type { CalendarStoreEvent } from "./calendar-store";
import { convertWallClock } from "./wall-clock";

/** The event form's fields, checked by CreateCalendarEventSchema (times as "2026-12-09T09:00:00Z"). */
export type CalendarEventInput = z.output<typeof CreateCalendarEventSchema>;

/** Reads and checks the event form; used in the browser before saving, and by the server actions. */
export function parseCalendarEventForm(formData: FormData) {
  const text = (name: string) => {
    const value = formData.get(name);
    return typeof value === "string" && value.trim() !== "" ? value : undefined;
  };
  const time = (name: string) => {
    const value = text(name);
    return value ? `${value}:00Z` : undefined;
  };

  return CreateCalendarEventSchema.safeParse({
    title: formData.get("title"),
    startAt: time("startAt"),
    endAt: time("endAt"),
    isAllDay: formData.get("isAllDay") === "on",
    location: text("location"),
    notes: text("notes"),
    projectId: text("projectId"),
    intentionIds: formData.getAll("intentionIds"),
    timeZone: text("timeZone"),
  });
}

/**
 * The form's times are read on the clock of the zone picked in the form;
 * the calendar stores them on the user's main zone's clock. So 9:00am
 * entered as Chicago time is saved as 8:00am for a Denver user. The picked
 * zone is remembered only when it differs from the main one. All-day
 * events are just dates, so they're never shifted.
 */
export function storedEventTimes(input: CalendarEventInput, mainTimeZone: string) {
  const eventTimeZone = input.isAllDay ? mainTimeZone : (input.timeZone ?? mainTimeZone);
  const toMainZone = (value?: string) =>
    value ? convertWallClock(new Date(value), eventTimeZone, mainTimeZone) : undefined;

  return {
    startAt: toMainZone(input.startAt),
    endAt: toMainZone(input.endAt),
    timeZone: eventTimeZone === mainTimeZone ? undefined : eventTimeZone,
  };
}

/**
 * The event as the calendar shows it while its save is on the way: the
 * form's fields, the chosen intentions' colors, and anything the form
 * doesn't touch (like a journal entry) kept from the event being edited.
 */
export function draftCalendarEvent({
  id,
  input,
  mainTimeZone,
  intentions,
  existing,
}: {
  id: string;
  input: CalendarEventInput;
  mainTimeZone: string;
  intentions: { id: string; color: string | null; createdAt: Date }[];
  existing?: CalendarStoreEvent;
}): CalendarStoreEvent {
  const times = storedEventTimes(input, mainTimeZone);
  const chosen = new Set(input.intentionIds ?? []);
  const now = new Date();

  return {
    userId: "",
    googleEventId: null,
    googleEtag: null,
    lastSyncedAt: null,
    createdAt: now,
    journalEntry: null,
    ...existing,
    id,
    title: input.title,
    startAt: times.startAt ?? null,
    endAt: times.endAt ?? null,
    timeZone: times.timeZone ?? null,
    isAllDay: input.isAllDay ?? false,
    location: input.location ?? null,
    notes: input.notes ?? null,
    projectId: input.projectId ?? null,
    updatedAt: now,
    intentions: intentions
      .filter((intention) => chosen.has(intention.id))
      .map(({ color, createdAt }) => ({ intention: { color, createdAt } })),
  };
}
