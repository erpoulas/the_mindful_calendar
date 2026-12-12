import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "./api-client";
import type { storedIntentions } from "./stored-reads";
import { StoreArea } from "./store-area";

export type StoredIntention = Omit<Awaited<ReturnType<typeof storedIntentions>>[number], "userId">;

/** The user's intentions, kept in the browser's store for the Intentions popup, tags and pickers. */
export const intentionsQuery = queryOptions({
  queryKey: ["intentions"],
  queryFn: () => api.get<StoredIntention[]>("/api/intentions"),
});

/** How many events counted toward one intention in each of the last 8 weeks (events change it, so it's loaded on each opening). */
export const intentionWeeksQuery = (intentionId: string) =>
  queryOptions({
    queryKey: ["intentions", intentionId, "weeks"],
    queryFn: () => api.get<number[]>(`/api/intentions/${intentionId}/weeks`),
  });

/** The intentions in the browser's store; each save shows its change here at once. */
export class IntentionsStore extends StoreArea {
  constructor(queryClient: QueryClient) {
    super(queryClient, "intentions");
  }

  find(id: string) {
    return this.queryClient.getQueryData(intentionsQuery.queryKey)?.find((intention) => intention.id === id);
  }

  add(intention: { id: string; name: string; color: string | null }) {
    this.change((intentions) => [...intentions, { ...intention, isSystem: false, createdAt: new Date() }]);
  }

  update(id: string, change: { name?: string; color: string | null }) {
    this.change((intentions) => intentions.map((intention) => (intention.id === id ? { ...intention, ...change } : intention)));
  }

  remove(id: string) {
    this.change((intentions) => intentions.filter((intention) => intention.id !== id));
  }

  /** Events are drawn in their intentions' colors, and projects and menu items carry their tags, so those reload too. */
  override async refresh() {
    await Promise.all(
      [this.area, "events", "projects", "dopamineMenu"].map((area) =>
        this.queryClient.invalidateQueries({ queryKey: [area] }),
      ),
    );
  }

  private change(update: (intentions: StoredIntention[]) => StoredIntention[]) {
    this.queryClient.setQueryData(intentionsQuery.queryKey, (intentions) => intentions && update(intentions));
  }
}
