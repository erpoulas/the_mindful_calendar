import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "./api-client";
import { sortByOrder } from "./dropped-positions";
import type { listPostIts } from "./post-its";
import { StoreArea } from "./store-area";

export type StoredPostIt = Omit<Awaited<ReturnType<typeof listPostIts>>[number], "userId">;

/** The post-its beside the calendar, in board order, kept in the browser's store. */
export const postItsQuery = queryOptions({
  queryKey: ["postIts"],
  queryFn: () => api.get<StoredPostIt[]>("/api/post-its"),
});

/** The post-its in the browser's store; each save shows its change here at once. */
export class PostItsStore extends StoreArea {
  constructor(queryClient: QueryClient) {
    super(queryClient, "postIts");
  }

  find(id: string) {
    return this.postIts().find((postIt) => postIt.id === id);
  }

  add({ id, text }: { id: string; text: string }) {
    this.change((postIts) => {
      const order = postIts.length > 0 ? Math.max(...postIts.map((postIt) => postIt.order)) + 1 : 0;
      return [...postIts, { id, text, order, createdAt: new Date() }];
    });
  }

  setText(id: string, text: string) {
    this.change((postIts) => postIts.map((postIt) => (postIt.id === id ? { ...postIt, text } : postIt)));
  }

  remove(id: string) {
    this.change((postIts) => postIts.filter((postIt) => postIt.id !== id));
  }

  /** `orderedIds` is every post-it's id, in the order they now sit. */
  reorder(orderedIds: string[]) {
    this.change((postIts) =>
      sortByOrder(postIts, orderedIds, (postIt) => postIt.id).map((postIt, order) => ({ ...postIt, order })),
    );
  }

  /** The "Post-its" quick list mirrors the post-its, so it reloads too. */
  override async refresh() {
    await Promise.all(
      [this.area, "quickLists"].map((area) => this.queryClient.invalidateQueries({ queryKey: [area] })),
    );
  }

  private postIts() {
    return this.queryClient.getQueryData(postItsQuery.queryKey) ?? [];
  }

  private change(update: (postIts: StoredPostIt[]) => StoredPostIt[]) {
    this.queryClient.setQueryData(postItsQuery.queryKey, (postIts) => postIts && update(postIts));
  }
}
