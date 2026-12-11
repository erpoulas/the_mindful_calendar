"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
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

type EventMove = { eventId: string; startAt: Date; endAt: Date | null };

/** A drag on the calendar: the event moves at once and saves in the background. */
export function useMoveEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: EVENT_SAVE,
    mutationFn: ({ eventId, startAt, endAt }: EventMove) =>
      api.patch(`/api/events/${eventId}/move`, { startAt, endAt }),
    onMutate: async ({ eventId, startAt, endAt }) => {
      const store = new CalendarEventStore(queryClient);
      await store.stopLoads();
      const undo = store.snapshot();
      const event = store.find(eventId);
      if (event) store.put({ ...event, startAt, endAt });
      return { undo, title: event?.title ?? "the event" };
    },
    onError: (_error, _move, saved) => {
      saved?.undo();
      toast.error(`Couldn't move “${saved?.title}”. It's back where it was.`);
    },
    onSettled: () => refreshAfterLastSave(queryClient),
  });
}
