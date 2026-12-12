import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import { intentionsQuery, IntentionsStore, intentionWeeksQuery, type StoredIntention } from "@/lib/intentions-store";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => []) } }));

const INTENTIONS: StoredIntention[] = [
  { id: "i1", name: "Health", color: "sage", isSystem: false, createdAt: new Date("2026-11-01T00:00:00Z") },
  { id: "j", name: "Journal", color: null, isSystem: true, createdAt: new Date("2026-11-02T00:00:00Z") },
];

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(intentionsQuery.queryKey, INTENTIONS);
  return { queryClient, store: new IntentionsStore(queryClient), intentions: () => queryClient.getQueryData(intentionsQuery.queryKey)! };
}

describe("intentionWeeksQuery", () => {
  it("loads one intention's weeks, in the intentions area", async () => {
    await makeQueryClient().fetchQuery(intentionWeeksQuery("i1"));

    expect(intentionWeeksQuery("i1").queryKey).toEqual(["intentions", "i1", "weeks"]);
    expect(api.get).toHaveBeenCalledWith("/api/intentions/i1/weeks");
  });
});

describe("IntentionsStore", () => {
  it("adds one at the end and finds it", () => {
    const { store, intentions } = setUp();

    store.add({ id: "i2", name: "Family", color: null });

    expect(intentions()[2]).toMatchObject({ id: "i2", name: "Family", color: null, isSystem: false });
    expect(store.find("i2")?.name).toBe("Family");
  });

  it("renames and recolors one, and removes one", () => {
    const { store, intentions } = setUp();

    store.update("i1", { name: "Body", color: null });
    store.update("j", { color: "grape" });
    store.remove("i1");

    expect(intentions()).toEqual([{ ...INTENTIONS[1], color: "grape" }]);
  });

  it("reloads the events, projects and dopamine menu tagged with intentions along with them", async () => {
    const { queryClient, store } = setUp();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await store.refresh();

    expect(invalidate.mock.calls.map(([filter]) => filter?.queryKey)).toEqual([
      ["intentions"],
      ["events"],
      ["projects"],
      ["dopamineMenu"],
    ]);
  });
});
