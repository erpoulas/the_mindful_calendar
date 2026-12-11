import { describe, expect, it, vi } from "vitest";
import { dailyAffirmationPick } from "@/lib/affirmations";
import type { AffirmationsBoard } from "@/lib/affirmations-board";
import { affirmationsQuery, AffirmationsStore, todayAffirmation } from "@/lib/affirmations-store";
import { api } from "@/lib/api-client";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => ({})) } }));

const BOARD: AffirmationsBoard = {
  items: [
    { id: "a1", text: "I can" },
    { id: "a2", text: "I am enough" },
  ],
  chosen: null,
  timeZone: "UTC",
  userId: "user-1",
};

function setUp(board = BOARD) {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(affirmationsQuery.queryKey, board);
  return { store: new AffirmationsStore(queryClient), board: () => queryClient.getQueryData(affirmationsQuery.queryKey)! };
}

describe("affirmationsQuery", () => {
  it("loads the board from the affirmations endpoint, under the affirmations area", async () => {
    await makeQueryClient().fetchQuery(affirmationsQuery);

    expect(affirmationsQuery.queryKey).toEqual(["affirmations"]);
    expect(api.get).toHaveBeenCalledWith("/api/affirmations");
  });
});

describe("AffirmationsStore", () => {
  it("adds to the end of the list, and finds by id", () => {
    const { store, board } = setUp();

    store.add({ id: "a3", text: "I rest" });

    expect(board().items.map((item) => item.text)).toEqual(["I can", "I am enough", "I rest"]);
    expect(store.find("a3")?.text).toBe("I rest");
  });

  it("renames one", () => {
    const { store, board } = setUp();

    store.rename("a1", "I can do hard things");

    expect(board().items[0].text).toBe("I can do hard things");
  });

  it("removes one", () => {
    const { store, board } = setUp();

    store.remove("a2");

    expect(board().items.map((item) => item.id)).toEqual(["a1"]);
  });

  it("chooses one for today, counted in the user's zone, or pins it until unpinned", () => {
    vi.useFakeTimers({ now: new Date("2026-12-10T12:00:00Z") });
    const { store, board } = setUp();

    store.choose("I rest", false);
    expect(board().chosen).toEqual({ text: "I rest", keepUntil: new Date("2026-12-10T00:00:00Z") });

    store.choose("I rest", true);
    expect(board().chosen).toEqual({ text: "I rest", keepUntil: null });
    vi.useRealTimers();
  });
});

describe("todayAffirmation", () => {
  it("shows the chosen one and whether it's pinned, else the day's pick, as the server picks it", () => {
    vi.useFakeTimers({ now: new Date("2026-12-10T12:00:00Z") });

    expect(todayAffirmation(BOARD)).toEqual({
      text: dailyAffirmationPick(BOARD.items, "user-1", "UTC")?.text,
      pinned: false,
    });
    expect(todayAffirmation({ ...BOARD, items: [] })).toEqual({ text: null, pinned: false });
    expect(todayAffirmation({ ...BOARD, chosen: { text: "I rest", keepUntil: new Date("2026-12-10T00:00:00Z") } })).toEqual({
      text: "I rest",
      pinned: false,
    });
    expect(todayAffirmation({ ...BOARD, chosen: { text: "I rest", keepUntil: null } })).toEqual({
      text: "I rest",
      pinned: true,
    });
    vi.useRealTimers();
  });
});
