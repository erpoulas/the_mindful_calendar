"use client";

import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { StoreArea } from "@/lib/store-area";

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
  failed: (name: string) => string;
  /** A "Try again" button on the message, for something typed that would be lost. */
  offerRetry?: boolean;
  /** Redraw the server-drawn rest of the page once saved (sidebar totals, post-its). */
  redrawPage?: boolean;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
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
      if (offerRetry) toast.error(message, { action: { label: "Try again", onClick: () => mutation.mutate(change) } });
      else toast.error(message);
    },
    onSettled: () => {
      // Reload to match the server, unless another save is still on its
      // way: its change is on screen ahead of the server, and an early
      // reload would briefly undo it.
      if (queryClient.isMutating({ mutationKey: [area] }) <= 1) void store(queryClient).refresh();
      if (redrawPage) router.refresh();
    },
  });
  return mutation;
}
