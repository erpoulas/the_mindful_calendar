import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Sheet } from "@/components/ui/sheet";

const NOTEBOOK_ART = {
  src: "/panel-art/side-popup-journal.png",
  width: 818,
  height: 1099,
  paperArea: { top: 4.5, right: 2.2, bottom: 4, left: 12.2 },
};

describe("Sheet with panel art", () => {
  it("keeps the scrolling area inside the paper of the art", async () => {
    render(
      <Sheet open onOpenChange={() => {}} title="Journals" backgroundImage={NOTEBOOK_ART}>
        <p>Journal list</p>
      </Sheet>,
    );

    const scrollArea = (await screen.findByText("Journal list")).closest(".overflow-y-auto");
    expect(scrollArea).toHaveStyle({ top: "4.5%", right: "2.2%", bottom: "4%", left: "12.2%" });
  });

  it("puts the header in the art's own corner when the art names one", async () => {
    render(
      <Sheet
        open
        onOpenChange={() => {}}
        title="Dopamine Menu"
        size="center"
        backgroundImage={{ ...NOTEBOOK_ART, headerAt: { top: 3, left: 4 } }}
        headerStart={<button type="button">Back</button>}
      >
        <p>Menu</p>
      </Sheet>,
    );

    const header = (await screen.findByRole("button", { name: "Back" })).closest(".absolute");
    expect(header).toHaveStyle({ top: "3%", left: "4%" });
    // Not inside the scrolling paper area, which starts lower down.
    expect(header).not.toHaveClass("overflow-y-auto");
  });
});

describe("Sheet with art whose middle stretches on phones", () => {
  const MENU_ART = {
    src: "/panel-art/dopamine-menu-card.png",
    width: 1000,
    height: 1500,
    paperArea: { top: 28, right: 15, bottom: 27, left: 15 },
    headerAt: { top: 3, left: 5 },
    stretchRows: { top: 30, bottom: 30 },
  };

  function renderMenu() {
    return render(
      <Sheet
        open
        onOpenChange={() => {}}
        title="Dopamine Menu"
        size="center"
        backgroundImage={MENU_ART}
        headerStart={<button type="button">Back</button>}
      >
        <p>Menu</p>
      </Sheet>,
    );
  }

  it("draws the art as a frame whose top and bottom rows keep their shape", async () => {
    const { baseElement } = renderMenu();
    await screen.findByText("Menu");

    const frame = baseElement.querySelector<HTMLElement>("[data-stretching-art]");
    expect(frame).not.toBeNull();
    // Only the band between 30% and 70% of the photo's height stretches.
    expect(frame!.style.borderImageSlice).toBe("30% 0 30% 0 fill");
    expect(frame!.style.borderImageSource).toContain("dopamine-menu-card.png");
    // Taller than the photo only on phones.
    expect(frame).toHaveClass("max-sm:h-(--art-tall-h)");
  });

  it("measures the paper and header from the photo's own height, so they stay put when the middle stretches", async () => {
    renderMenu();

    const scrollArea = (await screen.findByText("Menu")).closest<HTMLElement>(".overflow-y-auto");
    expect(scrollArea!.style.top).toBe("calc(var(--art-h) * 0.28)");
    expect(scrollArea!.style.bottom).toBe("calc(var(--art-h) * 0.27)");
    expect(scrollArea).toHaveStyle({ left: "15%", right: "15%" });

    const header = (await screen.findByRole("button", { name: "Back" })).closest<HTMLElement>(".absolute");
    expect(header!.style.top).toBe("calc(var(--art-h) * 0.03)");
  });
});
