"use client";

import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { PostItsStore } from "@/lib/post-its-store";
import { useStoreSave } from "./use-store-save";

const postItsStore = (queryClient: QueryClient) => new PostItsStore(queryClient);
const textOf = (store: PostItsStore, id: string) => store.find(id)?.text ?? "the post-it";

/** Every change to the post-its: each shows at once and saves in the background. */
export function usePostItSaves() {
  const add = useStoreSave({
    store: postItsStore,
    send: (postIt: { id: string; text: string }) => api.post("/api/post-its", postIt),
    show: (store, postIt) => {
      store.add(postIt);
      return postIt.text;
    },
    failed: (text) => `Couldn't add the post-it “${text}”.`,
    offerRetry: true,
  });
  const setText = useStoreSave({
    store: postItsStore,
    send: ({ id, text }: { id: string; text: string }) => api.patch(`/api/post-its/${id}`, { text }),
    show: (store, { id, text }) => {
      store.setText(id, text);
      return text;
    },
    failed: (text) => `Couldn't save “${text}”. It's back as it was.`,
    offerRetry: true,
  });
  const remove = useStoreSave({
    store: postItsStore,
    send: (id: string) => api.delete(`/api/post-its/${id}`),
    show: (store, id) => {
      const text = textOf(store, id);
      store.remove(id);
      return text;
    },
    failed: (text) => `Couldn't remove “${text}”. It's back.`,
  });
  const reorder = useStoreSave({
    store: postItsStore,
    send: (orderedIds: string[]) => api.put("/api/post-its/order", { orderedIds }),
    show: (store, orderedIds) => {
      store.reorder(orderedIds);
      return "";
    },
    failed: () => "Couldn't save your post-its' new order. They're back where they were.",
  });

  return {
    /** Made here, so a retried save can't add it twice. */
    add: (text: string) => add.mutate({ id: crypto.randomUUID(), text }),
    setText: (id: string, text: string) => setText.mutate({ id, text }),
    remove: (id: string) => remove.mutate(id),
    reorder: (orderedIds: string[]) => reorder.mutate(orderedIds),
  };
}
