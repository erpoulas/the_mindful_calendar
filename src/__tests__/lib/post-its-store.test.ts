import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import { makeQueryClient } from "@/lib/query-client";
import { postItsQuery, PostItsStore, type StoredPostIt } from "@/lib/post-its-store";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => []) } }));

const POST_ITS: StoredPostIt[] = [
  { id: "p1", text: "Buy stamps", order: 0, createdAt: new Date("2026-12-01T00:00:00Z") },
  { id: "p2", text: "Call mum", order: 1, createdAt: new Date("2026-12-02T00:00:00Z") },
];

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(postItsQuery.queryKey, POST_ITS);
  return { queryClient, store: new PostItsStore(queryClient), postIts: () => queryClient.getQueryData(postItsQuery.queryKey)! };
}

describe("postItsQuery", () => {
  it("loads the post-its from the API", async () => {
    await makeQueryClient().fetchQuery(postItsQuery);

    expect(api.get).toHaveBeenCalledWith("/api/post-its");
  });
});

describe("PostItsStore", () => {
  it("adds one at the end of the board and finds it", () => {
    const { store, postIts } = setUp();

    store.add({ id: "p3", text: "Water plants" });

    expect(postIts().map((postIt) => postIt.id)).toEqual(["p1", "p2", "p3"]);
    expect(store.find("p3")).toMatchObject({ text: "Water plants", order: 2 });
  });

  it("rewords one and removes one", () => {
    const { store, postIts } = setUp();

    store.setText("p2", "Call dad");
    store.remove("p1");

    expect(postIts()).toEqual([{ ...POST_ITS[1], text: "Call dad" }]);
  });

  it("puts them in a new order", () => {
    const { store, postIts } = setUp();

    store.reorder(["p2", "p1"]);

    expect(postIts().map((postIt) => [postIt.id, postIt.order])).toEqual([["p2", 0], ["p1", 1]]);
  });

  it("reloads the quick lists along with them, since the Post-its list mirrors them", async () => {
    const { queryClient, store } = setUp();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await store.refresh();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["postIts"] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["quickLists"] });
  });
});
