import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Sheet } from "@/components/ui/sheet";
import { AFFIRMATIONS_ART, AuraPhoto } from "@/app/dashboard/overlays/affirmations-art";

describe("AuraPhoto", () => {
  it("zooms the photo to fill its box, keeping its shape, and softens it", () => {
    const { container } = render(<AuraPhoto sizes="20rem" blurClassName="blur-[3px]" />);
    const photo = container.querySelector("img")!;

    expect(photo).toHaveClass("object-cover", "blur-[3px]", "scale-110");
    expect(photo).not.toHaveClass("object-fill");
  });
});

function renderCard() {
  return render(
    <Sheet open onOpenChange={() => {}} title="Affirmations" size="center" backgroundImage={AFFIRMATIONS_ART}>
      <p>List</p>
    </Sheet>,
  );
}

describe("AFFIRMATIONS_ART", () => {
  it("draws the card from the user's own aura photo, softened, instead of a pre-made picture", async () => {
    const { baseElement } = renderCard();
    await screen.findByText("List");

    const auras = [...baseElement.querySelectorAll<HTMLImageElement>("img")].filter((img) =>
      decodeURIComponent(img.src).includes("affirmation-aura.jpg"),
    );
    // The card on bigger screens, and the screen behind a phone page.
    expect(auras).toHaveLength(2);
    for (const aura of auras) expect(aura.className).toContain("blur-");
  });

  it("puts the orchid in the card's corner, tilted, once", async () => {
    const { baseElement } = renderCard();
    await screen.findByText("List");

    const orchids = [...baseElement.querySelectorAll<HTMLImageElement>("img")].filter((img) =>
      decodeURIComponent(img.src).includes("positive-affirmations.png"),
    );
    expect(orchids).toHaveLength(1);
    expect(orchids[0]).toHaveClass("rotate-12");
  });

  it("is a full-screen page on phones", async () => {
    const { baseElement } = renderCard();
    await screen.findByText("List");

    expect(baseElement.querySelector("[role=dialog]")).toHaveClass("max-sm:fixed", "max-sm:inset-0", "max-sm:overflow-y-auto");
  });

  it("keeps the header and writing area where they were on the old card picture", () => {
    // The old picture was 1104x1890 with the card at x 0-1012, y 90-1890.
    expect(AFFIRMATIONS_ART.paperArea.top).toBeCloseTo(((0.24 * 1890 - 90) / 1800) * 100, 0);
    expect(AFFIRMATIONS_ART.headerAt!.top).toBeCloseTo(((0.09 * 1890 - 90) / 1800) * 100, 0);
  });
});
