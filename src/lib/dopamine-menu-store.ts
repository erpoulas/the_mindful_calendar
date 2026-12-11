import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "./api-client";
import type { DopamineCourse } from "./dopamine-courses";
import type { DopamineMenu } from "./dopamine-menu-board";
import { StoreArea } from "./store-area";

export type DopamineMenuItem = DopamineMenu["items"][number];

/** The Dopamine menu popup's data, kept in the browser's store. */
export const dopamineMenuQuery = queryOptions({
  queryKey: ["dopamineMenu"],
  queryFn: () => api.get<DopamineMenu>("/api/dopamine-menu"),
});

/** The menu in the browser's store; each save shows its change here at once. */
export class DopamineMenuStore extends StoreArea {
  constructor(queryClient: QueryClient) {
    super(queryClient, "dopamineMenu");
  }

  find(id: string) {
    return this.menu()?.items.find((item) => item.id === id);
  }

  add(item: { id: string; text: string; course: DopamineCourse | null }) {
    this.change((menu) => ({ ...menu, items: [...menu.items, { ...item, intentionId: null }] }));
  }

  /** New text, an intention or a course for one item. */
  update(id: string, change: Partial<Omit<DopamineMenuItem, "id">>) {
    this.change((menu) => ({
      ...menu,
      items: menu.items.map((item) => (item.id === id ? { ...item, ...change } : item)),
    }));
  }

  remove(id: string) {
    this.change((menu) => ({ ...menu, items: menu.items.filter((item) => item.id !== id) }));
  }

  private menu() {
    return this.queryClient.getQueryData(dopamineMenuQuery.queryKey);
  }

  private change(update: (menu: DopamineMenu) => DopamineMenu) {
    this.queryClient.setQueryData(dopamineMenuQuery.queryKey, (menu) => menu && update(menu));
  }
}
