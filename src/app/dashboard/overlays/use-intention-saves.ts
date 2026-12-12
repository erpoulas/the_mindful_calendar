"use client";

import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { IntentionsStore } from "@/lib/intentions-store";
import { useStoreSave } from "../use-store-save";

const intentionsStore = (queryClient: QueryClient) => new IntentionsStore(queryClient);

type IntentionDetails = { name: string; color: string | null };

/**
 * Each change in the Intentions popup shows at once and saves in the
 * background. Changes to one already there redraw the page, since the
 * sidebar's intention totals show its name and color.
 */
export function useIntentionSaves() {
  const add = useStoreSave({
    store: intentionsStore,
    send: ({ color, ...intention }: IntentionDetails & { id: string }) =>
      api.post("/api/intentions", { ...intention, color: color ?? undefined }),
    show: (store, intention) => {
      store.add(intention);
      return intention.name;
    },
    failed: (name) => `Couldn't add “${name}”.`,
    offerRetry: true,
  });
  const edit = useStoreSave({
    store: intentionsStore,
    send: ({ id, name, color }: IntentionDetails & { id: string }) =>
      api.patch(`/api/intentions/${id}`, { name, color: color ?? undefined }),
    show: (store, { id, name, color }) => {
      const oldName = store.find(id)?.name ?? name;
      store.update(id, { name, color });
      return oldName;
    },
    failed: (name) => `Couldn't save your changes to “${name}”. It's back as it was.`,
    offerRetry: true,
    redrawPage: true,
  });
  const recolor = useStoreSave({
    store: intentionsStore,
    send: ({ id, color }: { id: string; color: string | null }) => api.patch(`/api/intentions/${id}`, { color }),
    show: (store, { id, color }) => {
      store.update(id, { color });
      return store.find(id)?.name ?? "the intention";
    },
    failed: (name) => `Couldn't change “${name}”'s color. It's back as it was.`,
    redrawPage: true,
  });
  const remove = useStoreSave({
    store: intentionsStore,
    send: (id: string) => api.delete(`/api/intentions/${id}`),
    show: (store, id) => {
      const name = store.find(id)?.name ?? "the intention";
      store.remove(id);
      return name;
    },
    failed: (name) => `Couldn't delete “${name}”. It's back.`,
    redrawPage: true,
  });

  return {
    // Made here, so a retried save can't add it twice.
    add: (details: IntentionDetails) => add.mutate({ ...details, id: crypto.randomUUID() }),
    edit: (id: string, details: IntentionDetails) => edit.mutate({ ...details, id }),
    recolor: (id: string, color: string | null) => recolor.mutate({ id, color }),
    remove: (id: string) => remove.mutate(id),
  };
}
