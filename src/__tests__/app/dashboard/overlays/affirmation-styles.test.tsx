import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Sheet } from "@/components/ui/sheet";
import { AFFIRMATIONS_ART } from "@/app/dashboard/overlays/affirmation-styles";

describe("AFFIRMATIONS_ART", () => {
  it("makes the card a full-screen page on phones, which scrolls wherever you touch", async () => {
    const { baseElement } = render(
      <Sheet open onOpenChange={() => {}} title="Affirmations" size="center" backgroundImage={AFFIRMATIONS_ART}>
        <p>List</p>
      </Sheet>,
    );
    await screen.findByText("List");

    expect(baseElement.querySelector("[data-stretching-art]")).not.toBeNull();
    expect(baseElement.querySelector("[role=dialog]")).toHaveClass("max-sm:fixed", "max-sm:inset-0", "max-sm:overflow-y-auto");
  });

  it("stretches only the aura between the orchid and the card's rounded bottom", () => {
    const { stretchRows, paperArea, headerAt } = AFFIRMATIONS_ART;
    // The orchid's lowest petal is 24% down the photo.
    expect(stretchRows!.top).toBeGreaterThanOrEqual(24);
    // The title and the top of the writing area keep their place in the unstretched top.
    expect(headerAt!.top).toBeLessThan(stretchRows!.top);
    expect(paperArea.top).toBeLessThanOrEqual(stretchRows!.top);
    expect(paperArea.bottom).toBeLessThanOrEqual(stretchRows!.bottom);
  });
});
