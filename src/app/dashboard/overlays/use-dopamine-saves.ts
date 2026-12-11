"use client";

import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { DopamineCourse } from "@/lib/dopamine-courses";
import { DopamineMenuStore, type DopamineMenuItem } from "@/lib/dopamine-menu-store";
import { useStoreSave } from "../use-store-save";

const dopamineStore = (queryClient: QueryClient) => new DopamineMenuStore(queryClient);

type ItemChange = { id: string; change: Partial<Omit<DopamineMenuItem, "id">> };

/** Each change to the menu shows at once and saves in the background. */
export function useDopamineSaves() {
  const add = useStoreSave({
    store: dopamineStore,
    send: (item: { id: string; text: string; course: DopamineCourse | null }) => api.post("/api/dopamine-menu", item),
    show: (store, item) => {
      store.add(item);
      return item.text;
    },
    failed: (text) => `Couldn't add “${text}”.`,
    offerRetry: true,
  });
  const showChange = (store: DopamineMenuStore, { id, change }: ItemChange) => {
    const text = store.find(id)?.text ?? "it";
    store.update(id, change);
    return change.text ?? text;
  };
  const sendChange = ({ id, change }: ItemChange) => api.patch(`/api/dopamine-menu/${id}`, change);
  const rename = useStoreSave({
    store: dopamineStore,
    send: sendChange,
    show: showChange,
    failed: (text) => `Couldn't save “${text}”. It's back as it was.`,
    offerRetry: true,
  });
  // A course or intention is one tap to pick again, so no "Try again".
  const retag = useStoreSave({
    store: dopamineStore,
    send: sendChange,
    show: showChange,
    failed: (text) => `Couldn't change “${text}”. It's back as it was.`,
  });
  const remove = useStoreSave({
    store: dopamineStore,
    send: (id: string) => api.delete(`/api/dopamine-menu/${id}`),
    show: (store, id) => {
      const text = store.find(id)?.text ?? "it";
      store.remove(id);
      return text;
    },
    failed: (text) => `Couldn't delete “${text}”. It's back on the menu.`,
  });

  return {
    // Made here, so a retried save can't add it twice.
    add: (text: string, course: DopamineCourse | null) => add.mutate({ id: crypto.randomUUID(), text, course }),
    setText: (id: string, text: string) => rename.mutate({ id, change: { text } }),
    setIntention: (id: string, intentionId: string | null) => retag.mutate({ id, change: { intentionId } }),
    setCourse: (id: string, course: DopamineCourse | null) => retag.mutate({ id, change: { course } }),
    remove: (id: string) => remove.mutate(id),
  };
}
