import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "./api-client";
import type { listQuickListsWithItems } from "./quick-lists";
import { StoreArea } from "./store-area";

/** A list as the popup shows it, with all its items. */
export type StoredQuickList = Awaited<ReturnType<typeof listQuickListsWithItems>>[number];
export type StoredQuickListItem = StoredQuickList["items"][number];

/** Every quick list, kept in the browser's store. */
export const quickListsQuery = queryOptions({
  queryKey: ["quickLists"],
  queryFn: () => api.get<StoredQuickList[]>("/api/quick-lists"),
});

/** Most recently opened first, then the newest, the same order the server sends. */
export function recentFirst(lists: StoredQuickList[]) {
  return [...lists].sort(
    (a, b) => b.lastOpenedAt.getTime() - a.lastOpenedAt.getTime() || b.createdAt.getTime() - a.createdAt.getTime(),
  );
}

/** The quick lists in the browser's store; each save shows its change here at once. */
export class QuickListsStore extends StoreArea {
  constructor(queryClient: QueryClient) {
    super(queryClient, "quickLists");
  }

  findList(listId: string) {
    return this.lists().find((list) => list.id === listId);
  }

  /** An item, with the list it's on. */
  findItem(itemId: string) {
    for (const list of this.lists()) {
      const item = list.items.find((one) => one.id === itemId);
      if (item) return { list, item };
    }
    return undefined;
  }

  addList(list: StoredQuickList) {
    this.change((lists) => [list, ...lists]);
  }

  renameList(listId: string, name: string) {
    this.changeList(listId, (list) => ({ ...list, name }));
  }

  markOpened(listId: string, at: Date) {
    this.changeList(listId, (list) => ({ ...list, lastOpenedAt: at }));
  }

  removeList(listId: string) {
    this.change((lists) => lists.filter((list) => list.id !== listId));
  }

  addItem(listId: string, item: StoredQuickListItem) {
    this.changeList(listId, (list) => ({ ...list, items: [...list.items, item] }));
  }

  changeItem(itemId: string, change: Partial<Omit<StoredQuickListItem, "id">>) {
    this.changeItems((items) => items.map((item) => (item.id === itemId ? { ...item, ...change } : item)));
  }

  removeItem(itemId: string) {
    this.changeItems((items) => items.filter((item) => item.id !== itemId));
  }

  /** Items on the Post-its list are post-its too, so the post-its reload as well. */
  override async refresh() {
    await Promise.all(
      [this.area, "postIts"].map((area) => this.queryClient.invalidateQueries({ queryKey: [area] })),
    );
  }

  private lists() {
    return this.queryClient.getQueryData(quickListsQuery.queryKey) ?? [];
  }

  private change(update: (lists: StoredQuickList[]) => StoredQuickList[]) {
    this.queryClient.setQueryData(quickListsQuery.queryKey, (lists) => lists && recentFirst(update(lists)));
  }

  private changeList(listId: string, update: (list: StoredQuickList) => StoredQuickList) {
    this.change((lists) => lists.map((list) => (list.id === listId ? update(list) : list)));
  }

  private changeItems(update: (items: StoredQuickListItem[]) => StoredQuickListItem[]) {
    this.change((lists) => lists.map((list) => ({ ...list, items: update(list.items) })));
  }
}
