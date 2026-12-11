"use client";

import type { QueryClient } from "@tanstack/react-query";
import type { KeepAffirmationFor } from "@/lib/affirmation-schemas";
import { AffirmationsStore } from "@/lib/affirmations-store";
import { api } from "@/lib/api-client";
import { useStoreSave } from "../use-store-save";

const affirmationsStore = (queryClient: QueryClient) => new AffirmationsStore(queryClient);

/** Adding, editing and deleting in "Your list"; each shows at once and saves in the background. */
export function useAffirmationListSaves() {
  const add = useStoreSave({
    store: affirmationsStore,
    send: (item: { id: string; text: string }) => api.post("/api/affirmations", item),
    show: (store, item) => {
      store.add(item);
      return item.text;
    },
    failed: (text) => `Couldn't add “${text}”.`,
    offerRetry: true,
  });
  const rename = useStoreSave({
    store: affirmationsStore,
    send: ({ id, text }: { id: string; text: string }) => api.patch(`/api/affirmations/${id}`, { text }),
    show: (store, { id, text }) => {
      store.rename(id, text);
      return text;
    },
    failed: (text) => `Couldn't save “${text}”. It's back as it was.`,
    offerRetry: true,
  });
  const remove = useStoreSave({
    store: affirmationsStore,
    send: (id: string) => api.delete(`/api/affirmations/${id}`),
    show: (store, id) => {
      const text = store.find(id)?.text ?? "it";
      store.remove(id);
      return text;
    },
    failed: (text) => `Couldn't delete “${text}”. It's back on your list.`,
  });

  return {
    // Made here, so a retried save can't add it twice.
    add: (text: string) => add.mutate({ id: crypto.randomUUID(), text }),
    rename: (id: string, text: string) => rename.mutate({ id, text }),
    remove: (id: string) => remove.mutate(id),
  };
}

/** Pinning one in place of the daily pick, and unpinning. */
export function useTodayAffirmationSaves() {
  const pin = useStoreSave({
    store: affirmationsStore,
    send: (pinned: { text: string; keepFor: KeepAffirmationFor }) => api.put("/api/affirmations/today", pinned),
    show: (store, { text, keepFor }) => {
      store.pin(text, keepFor);
      return text;
    },
    failed: (text) => `Couldn't pin “${text}”.`,
    offerRetry: true,
  });
  const unpin = useStoreSave({
    store: affirmationsStore,
    send: () => api.delete("/api/affirmations/today"),
    show: (store) => {
      store.unpin();
      return "it";
    },
    failed: () => "Couldn't unpin it. It's still pinned.",
  });

  return {
    pin: (text: string, keepFor: KeepAffirmationFor) => pin.mutate({ text, keepFor }),
    unpin: () => unpin.mutate(),
  };
}
