import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import type { DopamineMenu } from "@/lib/dopamine-menu-board";
import { dopamineMenuQuery, DopamineMenuStore } from "@/lib/dopamine-menu-store";
import { intentionsQuery } from "@/lib/intentions-store";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => ({})) } }));

const MENU: DopamineMenu = {
  items: [
    { id: "a", text: "Take a walk", intentionId: null, course: "APPETIZER" },
    { id: "b", text: "Bake bread", intentionId: "i1", course: null },
  ],
  pickId: "a",
};

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(dopamineMenuQuery.queryKey, MENU);
  return { store: new DopamineMenuStore(queryClient), menu: () => queryClient.getQueryData(dopamineMenuQuery.queryKey)! };
}

describe("dopamineMenuQuery and intentionsQuery", () => {
  it("load from their endpoints, under their areas", async () => {
    await makeQueryClient().fetchQuery(dopamineMenuQuery);
    await makeQueryClient().fetchQuery(intentionsQuery);

    expect(dopamineMenuQuery.queryKey).toEqual(["dopamineMenu"]);
    expect(intentionsQuery.queryKey).toEqual(["intentions"]);
    expect(api.get).toHaveBeenCalledWith("/api/dopamine-menu");
    expect(api.get).toHaveBeenCalledWith("/api/intentions");
  });
});

describe("DopamineMenuStore", () => {
  it("adds an item under its course, with no intention yet, and finds it", () => {
    const { store, menu } = setUp();

    store.add({ id: "c", text: "Dance", course: "DESSERT" });

    expect(menu().items[2]).toEqual({ id: "c", text: "Dance", intentionId: null, course: "DESSERT" });
    expect(store.find("c")?.text).toBe("Dance");
  });

  it("changes an item's text, intention or course, leaving the rest", () => {
    const { store, menu } = setUp();

    store.update("a", { text: "Take a long walk" });
    store.update("a", { intentionId: "i2" });
    store.update("b", { course: "SIDE" });

    expect(menu().items).toEqual([
      { id: "a", text: "Take a long walk", intentionId: "i2", course: "APPETIZER" },
      { id: "b", text: "Bake bread", intentionId: "i1", course: "SIDE" },
    ]);
    expect(menu().pickId).toBe("a");
  });

  it("removes an item", () => {
    const { store, menu } = setUp();

    store.remove("a");

    expect(menu().items.map((item) => item.id)).toEqual(["b"]);
  });
});
