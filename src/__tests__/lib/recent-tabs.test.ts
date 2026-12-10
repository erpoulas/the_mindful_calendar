import { describe, expect, it } from "vitest";
import { pickRecentTabs, pickTabs } from "@/lib/recent-tabs";

// Most recently opened first, as the database returns them.
const at = (day: number) => new Date(`2026-12-${String(day).padStart(2, "0")}`);
const LISTS = [
  { id: "e", name: "E", createdAt: at(5) },
  { id: "c", name: "C", createdAt: at(3) },
  { id: "a", name: "A", createdAt: at(1) },
  { id: "d", name: "D", createdAt: at(4) },
  { id: "b", name: "B", createdAt: at(2) },
];

describe("pickRecentTabs", () => {
  it("shows the 3 most recently opened, in the order they were made, so tapping between them doesn't shuffle them", () => {
    const { tabs, hasMore } = pickRecentTabs(LISTS, "e");

    expect(tabs.map((t) => t.id)).toEqual(["a", "c", "e"]);
    expect(hasMore).toBe(true);
  });

  it("always includes the open list, even one opened from the More page", () => {
    const { tabs } = pickRecentTabs(LISTS, "b");

    expect(tabs.map((t) => t.id)).toEqual(["b", "c", "e"]);
  });

  it("has no More when every list fits", () => {
    const { tabs, hasMore } = pickRecentTabs(LISTS.slice(0, 3), "e");

    expect(tabs).toHaveLength(3);
    expect(hasMore).toBe(false);
  });

  it("handles no lists", () => {
    expect(pickRecentTabs([], undefined)).toEqual({ tabs: [], hasMore: false });
  });
});

describe("pickTabs", () => {
  it("shows the first 3 in the order given, swapping in the open one for the last", () => {
    expect(pickTabs(LISTS, "e").tabs.map((t) => t.id)).toEqual(["e", "c", "a"]);
    expect(pickTabs(LISTS, "b").tabs.map((t) => t.id)).toEqual(["e", "c", "b"]);
    expect(pickTabs(LISTS, "b").hasMore).toBe(true);
  });
});
