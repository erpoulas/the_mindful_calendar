import { describe, expect, it } from "vitest";
import { placeTourCard, TOUR_STEPS, withoutTourParam } from "@/lib/guided-tour";

const viewport = { width: 1440, height: 900 };
const card = { width: 320, height: 200 };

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
