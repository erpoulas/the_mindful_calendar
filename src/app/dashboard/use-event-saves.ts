"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { draftCalendarEvent, type CalendarEventInput } from "@/lib/calendar-event-form";
import { CalendarEventStore } from "@/lib/calendar-store";

/** Every calendar save shares this key, to tell when the last one is done. */
const EVENT_SAVE = ["events"];

/**
 * After a save, reload the calendar to match the server, unless another save
 * is still on its way: its change is on screen ahead of the server, and an
 * early reload would briefly undo it.
 */
function refreshAfterLastSave(queryClient: QueryClient) {
  if (queryClient.isMutating({ mutationKey: EVENT_SAVE }) > 1) return;
  void new CalendarEventStore(queryClient).refresh();
}

/**
 * A change to the calendar that shows at once and saves in the background.
 * If the save fails, the calendar goes back as it was and a message says so.
 */
function useEventChange<Change>({
  send,
  show,
  failed,
  offerRetry = false,
  redrawPage = false,
}: {
  send: (change: Change) => Promise<unknown>;
  /** Puts the change on the calendar; returns the event's title for the message. */
  show: (store: CalendarEventStore, change: Change) => string | undefined;
  failed: (title: string) => string;
  /** A "Try again" button on the message, for changes typed into a form. */
  offerRetry?: boolean;
  /** Redraw the rest of the page once saved (sidebar totals, post-its). */
  redrawPage?: boolean;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useMutation({
    mutationKey: EVENT_SAVE,
    mutationFn: send,
    onMutate: async (change: Change) => {
      const store = new CalendarEventStore(queryClient);
      await store.stopLoads();
      const undo = store.snapshot();
      return { undo, title: show(store, change) ?? "the event" };
    },
    onError: (_error, change, saved) => {
      saved?.undo();
      const message = failed(saved?.title ?? "the event");
      if (offerRetry) toast.error(message, { action: { label: "Try again", onClick: () => mutation.mutate(change) } });
      else toast.error(message);
    },
    onSettled: () => {
      refreshAfterLastSave(queryClient);
      if (redrawPage) router.refresh();
    },
  });
  return mutation;
}

type EventMove = { eventId: string; startAt: Date; endAt: Date | null };

/** A drag on the calendar. */
export function useMoveEvent() {
  return useEventChange({
    send: ({ eventId, startAt, endAt }: EventMove) => api.patch(`/api/events/${eventId}/move`, { startAt, endAt }),
    show: (store, { eventId, startAt, endAt }) => {
      const event = store.find(eventId);
      if (event) store.put({ ...event, startAt, endAt });
      return event?.title;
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
  const show = (store: CalendarEventStore, { id, input }: EventFormChange) => {
    store.put(draftCalendarEvent({ id, input, ...details, existing: store.find(id) }));
    return input.title;
  };
  const create = useEventChange({
    send: ({ id, input, postItId }: EventFormChange) => api.post("/api/events", { ...input, id, postItId }),
    show,
    failed: (title) => `Couldn't add “${title}”.`,
    offerRetry: true,
    redrawPage: true,
  });
  const update = useEventChange({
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
  return useEventChange({
    send: ({ eventId }: { eventId: string }) => api.delete(`/api/events/${eventId}`),
    show: (store, { eventId }) => {
      const title = store.find(eventId)?.title;
      store.remove(eventId);
      return title;
    },
    failed: (title) => `Couldn't delete “${title}”. It's back on the calendar.`,
    offerRetry: true,
    redrawPage: true,
  });
}
