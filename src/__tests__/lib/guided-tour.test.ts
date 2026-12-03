import { describe, expect, it } from "vitest";
import { placeTourCard, TOUR_STEPS, tourScrollAmount, withoutTourParam } from "@/lib/guided-tour";

const viewport = { width: 1440, height: 900 };
const card = { width: 320, height: 200 };

describe("tourScrollAmount", () => {
  const phone = { width: 375, height: 667 };

  it("doesn't scroll when the element and the card both fit on screen", () => {
    const button = { top: 100, left: 20, width: 100, height: 40 };
    expect(tourScrollAmount(button, card, phone)).toBe(0);
  });

  it("scrolls down to an element below the screen, putting it near the top", () => {
    const postIts = { top: 1200, left: 12, width: 351, height: 300 };
    expect(tourScrollAmount(postIts, card, phone)).toBe(1200 - 16);
  });

  it("scrolls back up to an element above the screen", () => {
    const account = { top: -500, left: 120, width: 120, height: 30 };
    expect(tourScrollAmount(account, card, phone)).toBe(-500 - 16);
  });

  it("scrolls a showing element up when the card would have to cover it", () => {
    const panel = { top: 200, left: 12, width: 351, height: 250 };
    expect(tourScrollAmount(panel, card, phone)).toBe(200 - 16);
  });

  it("doesn't scroll for a tall element with room beside it (a laptop's sidebar)", () => {
    const sidebar = { top: 80, left: 20, width: 210, height: 800 };
    expect(tourScrollAmount(sidebar, card, viewport)).toBe(0);
  });
});

describe("placeTourCard", () => {
  it("centres the card when there's nothing to point at", () => {
    expect(placeTourCard(null, card, viewport)).toEqual({ top: 350, left: 560 });
  });

  it("puts the card under a small element near the top", () => {
    const button = { top: 100, left: 900, width: 100, height: 40 };
    expect(placeTourCard(button, card, viewport)).toEqual({ top: 152, left: 900 });
  });

  it("puts the card above an element near the bottom", () => {
    const link = { top: 800, left: 300, width: 100, height: 30 };
    expect(placeTourCard(link, card, viewport)).toEqual({ top: 588, left: 300 });
  });

  it("puts the card beside a tall element, right if there's room, else left", () => {
    const sidebar = { top: 80, left: 20, width: 210, height: 800 };
    expect(placeTourCard(sidebar, card, viewport)).toEqual({ top: 80, left: 242 });

    const postIts = { top: 80, left: 1100, width: 320, height: 800 };
    expect(placeTourCard(postIts, card, viewport)).toEqual({ top: 80, left: 768 });
  });

  it("keeps the card on screen next to an element at the right edge", () => {
    const account = { top: 10, left: 1300, width: 130, height: 40 };
    expect(placeTourCard(account, card, viewport).left).toBe(1440 - 320 - 16);
  });

  it("centres the card when an element fills the screen", () => {
    const everything = { top: 0, left: 0, width: 1440, height: 900 };
    expect(placeTourCard(everything, card, viewport)).toEqual({ top: 350, left: 560 });
  });
});

describe("withoutTourParam", () => {
  it("drops the tour param and keeps the rest", () => {
    expect(withoutTourParam("/dashboard", "tour=start")).toBe("/dashboard");
    expect(withoutTourParam("/dashboard", "mode=month&tour=start")).toBe("/dashboard?mode=month");
  });
});

describe("TOUR_STEPS", () => {
  it("starts with a welcome and points every other step at a different element", () => {
    expect(TOUR_STEPS[0].target).toBeUndefined();
    const targets = TOUR_STEPS.slice(1).map((step) => step.target);
    expect(targets.every(Boolean)).toBe(true);
    expect(new Set(targets).size).toBe(targets.length);
  });
});
