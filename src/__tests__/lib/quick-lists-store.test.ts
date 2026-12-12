import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import { makeQueryClient } from "@/lib/query-client";
import { QuickListsStore, quickListsQuery, type StoredQuickList } from "@/lib/quick-lists-store";
import { recentFirst } from "@/lib/recent-tabs";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => []) } }));

const makeList = (id: string, name: string, opened: string, items: StoredQuickList["items"] = []): StoredQuickList => ({
  id,
  name,
  isPostIts: false,
  createdAt: new Date("2026-12-01T00:00:00Z"),
  lastOpenedAt: new Date(opened),
  items,
});
const GROCERIES = makeList("l1", "Groceries", "2026-12-09T00:00:00Z", [
  { id: "i1", text: "Milk", done: false },
  { id: "i2", text: "Eggs", done: true },
]);
const PACKING = makeList("l2", "Packing", "2026-12-10T00:00:00Z");

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(quickListsQuery.queryKey, [PACKING, GROCERIES]);
  const lists = () => queryClient.getQueryData(quickListsQuery.queryKey)!;
  return { queryClient, store: new QuickListsStore(queryClient), lists, list: (id: string) => lists().find((l) => l.id === id)! };
}

describe("quickListsQuery", () => {
  it("loads every list from the quick lists endpoint, under the quickLists area", async () => {
    await makeQueryClient().fetchQuery(quickListsQuery);

    expect(quickListsQuery.queryKey).toEqual(["quickLists"]);
    expect(api.get).toHaveBeenCalledWith("/api/quick-lists");
  });
});

describe("recentFirst", () => {
  it("puts the most recently opened first, then the newest", () => {
    const older = { ...PACKING, id: "l3", lastOpenedAt: PACKING.lastOpenedAt, createdAt: new Date("2026-11-01T00:00:00Z") };

    expect(recentFirst([GROCERIES, older, PACKING]).map((l) => l.id)).toEqual(["l2", "l3", "l1"]);
  });
});

describe("QuickListsStore", () => {
  it("adds, renames, opens and removes lists", () => {
    const { store, lists, list } = setUp();
    const opened = new Date("2026-12-10T12:00:00Z");

    store.addList(makeList("l3", "Ideas", "2026-12-10T11:00:00Z"));
    store.renameList("l3", "Big ideas");
    store.markOpened("l1", opened);
    store.removeList("l2");

    expect(lists().map((l) => l.name)).toEqual(["Groceries", "Big ideas"]);
    expect(list("l1").lastOpenedAt).toEqual(opened);
  });

  it("adds, rewords, ticks and removes items, finding each one's list", () => {
    const { store, list } = setUp();

    store.addItem("l1", { id: "i3", text: "Bread", done: false });
    store.changeItem("i1", { text: "Oat milk" });
    store.changeItem("i2", { done: false });
    store.removeItem("i3");

    expect(list("l1").items).toEqual([
      { id: "i1", text: "Oat milk", done: false },
      { id: "i2", text: "Eggs", done: false },
    ]);
    expect(store.findItem("i2")).toEqual({ list: list("l1"), item: { id: "i2", text: "Eggs", done: false } });
    expect(store.findItem("nope")).toBeUndefined();
  });

  it("reloads the post-its along with them, since the Post-its list mirrors them", async () => {
    const { queryClient, store } = setUp();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await store.refresh();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["quickLists"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["postIts"] });
  });
});
