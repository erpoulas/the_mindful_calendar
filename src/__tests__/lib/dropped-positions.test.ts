import { describe, expect, it } from "vitest";
import { sortByOrder } from "@/lib/dropped-positions";

describe("sortByOrder", () => {
  const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const idOf = (item: { id: string }) => item.id;

  it("puts items in the given order", () => {
    expect(sortByOrder(items, ["c", "a", "b"], idOf).map(idOf)).toEqual(["c", "a", "b"]);
  });

  it("keeps the original order when there is no new order", () => {
    expect(sortByOrder(items, null, idOf)).toBe(items);
  });

  it("keeps items the order doesn't mention, after the ordered ones", () => {
    expect(sortByOrder(items, ["b"], idOf).map(idOf)).toEqual(["b", "a", "c"]);
  });
});
