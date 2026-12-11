"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { StoreArea } from "@/lib/store-area";
import { useRedrawPage } from "./use-redraw-page";

/**
 * A change that shows at once and saves in the background. If the save
 * fails, the store goes back as it was and a message says so. One area's
 * saves reach the server in the order they were made, so an edit can't
 * arrive before the add it edits; each still shows at once.
 */
export function useStoreSave<Change, Store extends StoreArea>({
  store,
  send,
  show,
  failed,
  offerRetry = false,
  redrawPage = false,
}: {
  /** The feature's store, e.g. `(queryClient) => new CalendarEventStore(queryClient)`. */
  store: (queryClient: QueryClient) => Store;
  send: (change: Change) => Promise<unknown>;
  /** Puts the change in the store; returns what to call it in a message, e.g. the event's title. */
  show: (store: Store, change: Change) => string;
  /** The message if the save fails; null for bookkeeping nobody needs to hear about. */
  failed: (name: string) => string | null;
  /** A "Try again" button on the message, for something typed that would be lost. */
  offerRetry?: boolean;
  /** Redraw the server-drawn rest of the page once saved (sidebar totals, post-its), always or for some changes. */
  redrawPage?: boolean | ((change: Change) => boolean);
}) {
  const queryClient = useQueryClient();
  const redraw = useRedrawPage();
  const area = store(queryClient).area;

  const mutation = useMutation({
    mutationKey: [area],
    scope: { id: area },
    mutationFn: send,
    onMutate: async (change: Change) => {
      const shown = store(queryClient);
      await shown.stopLoads();
      const undo = shown.snapshot();
      return { undo, name: show(shown, change) };
    },
    onError: (_error, change, saved) => {
      saved?.undo();
      const message = failed(saved?.name ?? "it");
      if (message === null) return;
      if (offerRetry) toast.error(message, { action: { label: "Try again", onClick: () => mutation.mutate(change) } });
      else toast.error(message);
    },
    onSettled: (_answer, _error, change) => {
      // Reload to match the server, unless another save is still on its
      // way: its change is on screen ahead of the server, and an early
      // reload would briefly undo it.
      if (queryClient.isMutating({ mutationKey: [area] }) <= 1) void store(queryClient).refresh();
      if (typeof redrawPage === "function" ? redrawPage(change) : redrawPage) redraw();
    },
  });
  return mutation;
}
