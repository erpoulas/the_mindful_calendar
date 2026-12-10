import { describe, expect, it } from "vitest";
import { fitPostItCount } from "@/lib/post-it-fit";

// The laptop column: 288px wide fits two 112px cards a row with a 12px gap.
const column = { width: 288, cardWidth: 112, cardHeight: 122, gap: 12, moreLinkHeight: 24 };

describe("fitPostItCount", () => {
  it("shows every note when they all fit", () => {
    // 4 rows of 2 = 8 slots, one of them the create card.
    expect(fitPostItCount({ ...column, height: 530, postItCount: 6 })).toBe(6);
    expect(fitPostItCount({ ...column, height: 530, postItCount: 7 })).toBe(7);
  });

  it("fills whole rows and leaves room for '+N more' when some don't fit", () => {
    // 4 rows fit without the link, but only 3 with it: 6 slots, 5 notes.
    expect(fitPostItCount({ ...column, height: 530, postItCount: 8 })).toBe(5);
    // 5 rows fit even with the link: 10 slots, 9 notes.
    expect(fitPostItCount({ ...column, height: 700, postItCount: 20 })).toBe(9);
  });

  it("counts a row that fits exactly, gap included only between rows", () => {
    expect(fitPostItCount({ ...column, height: 122 * 2 + 12, postItCount: 3 })).toBe(3);
    expect(fitPostItCount({ ...column, height: 122 * 2 + 11, postItCount: 3 })).toBe(1);
  });

  it("never goes below zero", () => {
    expect(fitPostItCount({ ...column, height: 50, postItCount: 4 })).toBe(0);
    expect(fitPostItCount({ ...column, width: 50, height: 0, postItCount: 0 })).toBe(0);
  });
});
