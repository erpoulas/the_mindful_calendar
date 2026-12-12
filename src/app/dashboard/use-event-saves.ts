"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { draftCalendarEvent, type CalendarEventInput } from "@/lib/calendar-event-form";
import { CalendarEventStore } from "@/lib/calendar-store";
import { PostItsStore } from "@/lib/post-its-store";
import { useStoreSave } from "./use-store-save";

const calendarStore = (queryClient: QueryClient) => new CalendarEventStore(queryClient);

type EventMove = { eventId: string; startAt: Date; endAt: Date | null };

/** A drag on the calendar. */
export function useMoveEvent() {
  return useStoreSave({
    store: calendarStore,
    send: ({ eventId, startAt, endAt }: EventMove) => api.patch(`/api/events/${eventId}/move`, { startAt, endAt }),
    show: (store, { eventId, startAt, endAt }) => {
      const event = store.find(eventId);
      if (event) store.put({ ...event, startAt, endAt });
      return event?.title ?? "the event";
    },
    failed: (title) => `Couldn't move “${title}”. It's back where it was.`,
  });
}

/** Where the event form saves to: a new event (maybe from a post-it), or an edit. */
export type EventFormSaveAs = { kind: "new"; postItId?: string } | { kind: "edit"; eventId: string };

type EventFormChange = { id: string; input: CalendarEventInput; postItId?: string };

/** The event form's save; returns a function to call with the checked form. */
export function useSaveEventForm(
  saveAs: EventFormSaveAs,
  /** What the calendar needs to draw the event before the server answers. */
  details: { mainTimeZone: string; intentions: { id: string; color: string | null; createdAt: Date }[] },
) {
  const postIts = new PostItsStore(useQueryClient());
  const show = (store: CalendarEventStore, { id, input }: EventFormChange) => {
    store.put(draftCalendarEvent({ id, input, ...details, existing: store.find(id) }));
    return input.title;
  };
  const create = useStoreSave({
    store: calendarStore,
    // A post-it dropped onto the calendar leaves the board at once; the
    // reload once saved brings it back if the save failed.
    send: ({ id, input, postItId }: EventFormChange) =>
      api.post("/api/events", { ...input, id, postItId }).finally(() => {
        if (postItId) void postIts.refresh();
      }),
    show: (store, change) => {
      if (change.postItId) postIts.remove(change.postItId);
      return show(store, change);
    },
    failed: (title) => `Couldn't add “${title}”.`,
    offerRetry: true,
    redrawPage: true,
  });
  const update = useStoreSave({
    store: calendarStore,
    send: ({ id, input }: EventFormChange) => api.patch(`/api/events/${id}`, input),
    show,
    failed: (title) => `Couldn't save your changes to “${title}”. It's back as it was.`,
    offerRetry: true,
    redrawPage: true,
  });

  return (input: CalendarEventInput) => {
    if (saveAs.kind === "edit") update.mutate({ id: saveAs.eventId, input });
    // Made here, so a retried save can't add the event twice.
    else create.mutate({ id: crypto.randomUUID(), input, postItId: saveAs.postItId });
  };
}

/** Delete from the edit form. */
export function useDeleteEvent() {
  return useStoreSave({
    store: calendarStore,
    send: ({ eventId }: { eventId: string }) => api.delete(`/api/events/${eventId}`),
    show: (store, { eventId }) => {
      const title = store.find(eventId)?.title ?? "the event";
      store.remove(eventId);
      return title;
    },
    failed: (title) => `Couldn't delete “${title}”. It's back on the calendar.`,
    offerRetry: true,
    redrawPage: true,
  });
}
