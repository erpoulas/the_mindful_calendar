"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { QuickListsStore } from "@/lib/quick-lists-store";
import { useStoreSave } from "../use-store-save";

const quickListsStore = (queryClient: QueryClient) => new QuickListsStore(queryClient);

// Items on the Post-its list are post-its too, which the server still draws
// beside the calendar, so changing one redraws the page.
type ItemChange = { itemId: string; onPostIts: boolean };

/** Every change in the Quick Lists popup: each shows at once and saves in the background. */
export function useQuickListSaves() {
  const store = quickListsStore(useQueryClient());
  const onPostIts = (itemId: string) => store.findItem(itemId)?.list.isPostIts ?? false;
  const itemText = (shown: QuickListsStore, itemId: string) => shown.findItem(itemId)?.item.text ?? "the item";
  const listName = (shown: QuickListsStore, listId: string) => shown.findList(listId)?.name ?? "the list";

  const createList = useStoreSave({
    store: quickListsStore,
    send: (list: { id: string; name: string }) => api.post("/api/quick-lists", list),
    show: (shown, { id, name }) => {
      const now = new Date();
      shown.addList({ id, name, isPostIts: false, createdAt: now, lastOpenedAt: now, items: [] });
      return name;
    },
    failed: (name) => `Couldn't make the list “${name}”.`,
    offerRetry: true,
  });
  const renameList = useStoreSave({
    store: quickListsStore,
    send: ({ listId, name }: { listId: string; name: string }) => api.patch(`/api/quick-lists/${listId}`, { name }),
    show: (shown, { listId, name }) => {
      shown.renameList(listId, name);
      return name;
    },
    failed: (name) => `Couldn't rename the list to “${name}”. It's back as it was.`,
    offerRetry: true,
  });
  const deleteList = useStoreSave({
    store: quickListsStore,
    send: (listId: string) => api.delete(`/api/quick-lists/${listId}`),
    show: (shown, listId) => {
      const name = listName(shown, listId);
      shown.removeList(listId);
      return name;
    },
    failed: (name) => `Couldn't delete “${name}”. It's back.`,
  });
  const markOpened = useStoreSave({
    store: quickListsStore,
    send: (listId: string) => api.post(`/api/quick-lists/${listId}/opened`),
    show: (shown, listId) => {
      shown.markOpened(listId, new Date());
      return listName(shown, listId);
    },
    failed: () => null,
  });
  const addItem = useStoreSave({
    store: quickListsStore,
    send: ({ listId, id, text }: { listId: string; id: string; text: string; onPostIts: boolean }) =>
      api.post(`/api/quick-lists/${listId}/items`, { id, text }),
    show: (shown, { listId, id, text }) => {
      shown.addItem(listId, { id, text, done: false });
      return text;
    },
    failed: (text) => `Couldn't add “${text}”.`,
    offerRetry: true,
    redrawPage: (change) => change.onPostIts,
  });
  const setText = useStoreSave({
    store: quickListsStore,
    send: ({ itemId, text }: ItemChange & { text: string }) => api.patch(`/api/quick-list-items/${itemId}`, { text }),
    show: (shown, { itemId, text }) => {
      shown.changeItem(itemId, { text });
      return text;
    },
    failed: (text) => `Couldn't save “${text}”. It's back as it was.`,
    offerRetry: true,
    redrawPage: (change) => change.onPostIts,
  });
  const setDone = useStoreSave({
    store: quickListsStore,
    send: ({ itemId, done }: { itemId: string; done: boolean }) => api.patch(`/api/quick-list-items/${itemId}`, { done }),
    show: (shown, { itemId, done }) => {
      const text = itemText(shown, itemId);
      shown.changeItem(itemId, { done });
      return text;
    },
    failed: (text) => `Couldn't save the tick on “${text}”.`,
  });
  const deleteItem = useStoreSave({
    store: quickListsStore,
    send: ({ itemId }: ItemChange) => api.delete(`/api/quick-list-items/${itemId}`),
    show: (shown, { itemId }) => {
      const text = itemText(shown, itemId);
      shown.removeItem(itemId);
      return text;
    },
    failed: (text) => `Couldn't delete “${text}”. It's back on the list.`,
    redrawPage: (change) => change.onPostIts,
  });
  const moveToPostIts = useStoreSave({
    store: quickListsStore,
    send: (itemId: string) => api.post(`/api/quick-list-items/${itemId}/post-it`),
    // It joins the Post-its list when the lists reload after the save.
    show: (shown, itemId) => {
      const text = itemText(shown, itemId);
      shown.removeItem(itemId);
      return text;
    },
    failed: (text) => `Couldn't move “${text}” to your post-its. It's back on the list.`,
    redrawPage: true,
  });

  return {
    /** Returns the new list's id, to open it. Made here, so a retried save can't make two. */
    createList: (name: string) => {
      const id = crypto.randomUUID();
      createList.mutate({ id, name });
      return id;
    },
    renameList: (listId: string, name: string) => renameList.mutate({ listId, name }),
    deleteList: (listId: string) => deleteList.mutate(listId),
    markOpened: (listId: string) => markOpened.mutate(listId),
    addItem: (listId: string, text: string) =>
      addItem.mutate({ listId, id: crypto.randomUUID(), text, onPostIts: store.findList(listId)?.isPostIts ?? false }),
    setText: (itemId: string, text: string) => setText.mutate({ itemId, text, onPostIts: onPostIts(itemId) }),
    setDone: (itemId: string, done: boolean) => setDone.mutate({ itemId, done }),
    deleteItem: (itemId: string) => deleteItem.mutate({ itemId, onPostIts: onPostIts(itemId) }),
    moveToPostIts: (itemId: string) => moveToPostIts.mutate(itemId),
  };
}
