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
  pinned: null,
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

  it("pins one for as long as chosen, counted in the user's zone, and unpins", () => {
    vi.useFakeTimers({ now: new Date("2026-12-10T12:00:00Z") });
    const { store, board } = setUp();

    store.pin("I rest", "week");
    expect(board().pinned).toEqual({ text: "I rest", keepUntil: new Date("2026-12-16T00:00:00Z") });

    store.unpin();
    expect(board().pinned).toBeNull();
    vi.useRealTimers();
  });
});

describe("todayAffirmation", () => {
  it("shows the pinned one with how long it lasts, else the day's pick, as the server picks it", () => {
    vi.useFakeTimers({ now: new Date("2026-12-10T12:00:00Z") });

    expect(todayAffirmation(BOARD)).toEqual({
      text: dailyAffirmationPick(BOARD.items, "user-1", "UTC")?.text,
      pinnedLabel: null,
    });
    expect(todayAffirmation({ ...BOARD, items: [] })).toEqual({ text: null, pinnedLabel: null });
    expect(todayAffirmation({ ...BOARD, pinned: { text: "I rest", keepUntil: new Date("2026-12-16T00:00:00Z") } })).toEqual({
      text: "I rest",
      pinnedLabel: "Pinned through Dec 16",
    });
    vi.useRealTimers();
  });
});
