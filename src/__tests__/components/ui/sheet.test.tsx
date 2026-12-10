import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { Sheet } from "@/components/ui/sheet";

const NOTEBOOK_ART = {
  src: "/panel-art/side-popup-journal.png",
  width: 818,
  height: 1099,
  paperArea: { top: 4.5, right: 2.2, bottom: 4, left: 12.2 },
};

describe("Sheet freezing the page behind it", () => {
  // globals.css stops every data-background-scroll box from scrolling while
  // the page holds a data-popup-open popup.
  it("marks an open photo popup", async () => {
    const { baseElement } = render(
      <Sheet open onOpenChange={() => {}} title="Journals" backgroundImage={NOTEBOOK_ART}>
        <p>Journal list</p>
      </Sheet>,
    );
    await screen.findByText("Journal list");
    expect(baseElement.querySelector("[role=dialog][data-popup-open]")).not.toBeNull();
  });

  it("marks an open plain popup", async () => {
    const { baseElement } = render(
      <Sheet open onOpenChange={() => {}} title="Account settings">
        <p>Settings</p>
      </Sheet>,
    );
    await screen.findByText("Settings");
    expect(baseElement.querySelector("[role=dialog][data-popup-open]")).not.toBeNull();
  });

  it("pins the page while open and lets go when it closes", async () => {
    const { unmount } = render(
      <Sheet open onOpenChange={() => {}} title="Account settings">
        <p>Settings</p>
      </Sheet>,
    );
    await screen.findByText("Settings");
    expect(document.body.style.position).toBe("fixed");
    unmount();
    expect(document.body.style.position).toBe("");
  });
});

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

describe("Sheet with art that shows its title", () => {
  it("shows the title beside the header's buttons, outside the scrolling paper", async () => {
    render(
      <Sheet
        open
        onOpenChange={() => {}}
        title="Affirmations"
        size="center"
        backgroundImage={{ ...NOTEBOOK_ART, headerAt: { top: 3, left: 4 }, titleClassName: "font-handwritten" }}
        headerStart={<button type="button">Back</button>}
      >
        <p>List</p>
      </Sheet>,
    );

    const heading = await screen.findByRole("heading", { name: "Affirmations" });
    expect(heading).toHaveClass("font-handwritten");
    expect(heading).not.toHaveClass("sr-only");
    expect(heading.closest(".overflow-y-auto")).toBeNull();
  });

  it("keeps it for screen readers only otherwise, since the art says what the popup is", async () => {
    render(
      <Sheet open onOpenChange={() => {}} title="Journals" backgroundImage={NOTEBOOK_ART}>
        <p>List</p>
      </Sheet>,
    );

    expect(await screen.findByRole("heading", { name: "Journals" })).toHaveClass("sr-only");
  });
});

describe("Sheet with art whose paper fades at the bottom", () => {
  it("scrolls everything on the paper as one piece, fading it out at the bottom edge", async () => {
    render(
      <Sheet open onOpenChange={() => {}} title="Affirmations" size="center" backgroundImage={{ ...NOTEBOOK_ART, fadeBottom: true }}>
        <p>List</p>
      </Sheet>,
    );

    const paper = (await screen.findByText("List")).closest<HTMLElement>(".overflow-y-auto")!;
    expect(paper).not.toHaveClass("sm:overflow-y-hidden");
    expect(paper).toHaveClass("[mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]");
    // Room below the last line, so it scrolls clear of the fade.
    expect(paper).toHaveClass("pb-6");
  });

  it("doesn't fade other paper", async () => {
    render(
      <Sheet open onOpenChange={() => {}} title="Journals" backgroundImage={NOTEBOOK_ART}>
        <p>List</p>
      </Sheet>,
    );

    const paper = (await screen.findByText("List")).closest<HTMLElement>(".overflow-y-auto")!;
    expect(paper.className).not.toContain("mask-image");
  });
});

describe("Sheet with drawn art", () => {
  const DRAWN_ART = {
    width: 1000,
    height: 1800,
    paperArea: { top: 20, right: 3, bottom: 4, left: 3 },
    backdrop: <div data-testid="aura" />,
    cornerPiece: <span data-testid="orchid" />,
    fadeBottom: true,
  };

  function renderDrawn() {
    return render(
      <Sheet open onOpenChange={() => {}} title="Affirmations" size="center" backgroundImage={DRAWN_ART}>
        <p>List</p>
      </Sheet>,
    );
  }

  it("draws the backdrop as the card, with the corner piece on it, instead of a photo", async () => {
    const { baseElement } = renderDrawn();
    await screen.findByText("List");

    const popup = baseElement.querySelector("[role=dialog]")!;
    expect(popup.querySelector("img")).toBeNull();
    expect(popup.querySelector("[data-testid=aura]")!.parentElement).toHaveClass("max-sm:hidden");
    expect(popup.querySelectorAll("[data-testid=orchid]")).toHaveLength(1);
  });

  it("on phones, is a full-screen page scrolling over the backdrop, which stays still behind it", async () => {
    const { baseElement } = renderDrawn();
    await screen.findByText("List");

    const popup = baseElement.querySelector("[role=dialog]")!;
    expect(popup).toHaveClass("max-sm:fixed", "max-sm:inset-0", "max-sm:overflow-y-auto");
    const behind = [...baseElement.querySelectorAll("[data-testid=aura]")].find((aura) => !popup.contains(aura));
    expect(behind!.parentElement).toHaveClass("sm:hidden");
  });

  it("fades a phone page at the bottom of the screen, and the card at its paper's edge", async () => {
    const { baseElement } = renderDrawn();
    const paper = (await screen.findByText("List")).closest<HTMLElement>(".overflow-y-auto")!;

    expect(baseElement.querySelector("[role=dialog]")).toHaveClass(
      "max-sm:[mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)]",
    );
    expect(paper).toHaveClass("sm:[mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]");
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
    backgroundColor: "#fffcf0",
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
  });

  it("fills a phone's screen and scrolls as one page, the frame growing to fit the menu", async () => {
    const { baseElement } = renderMenu();
    const menu = await screen.findByText("Menu");

    // The whole popup scrolls (iPhones wouldn't scroll the small inner box).
    const popup = baseElement.querySelector<HTMLElement>("[data-stretching-art]")!.closest<HTMLElement>("[role=dialog]");
    expect(popup).toHaveClass("max-sm:fixed", "max-sm:inset-0", "max-sm:overflow-y-auto");
    // It stops at its ends instead of bouncing, and any bounce shows the card's cream, not the page.
    expect(popup).toHaveClass("max-sm:overscroll-none", "max-sm:bg-(--art-bg)");
    expect(popup!.style.getPropertyValue("--art-bg")).toBe("#fffcf0");
    // The frame sits behind the menu and is as tall as it.
    expect(baseElement.querySelector("[data-stretching-art]")).toHaveClass("max-sm:absolute", "max-sm:inset-0");
    // The paper area joins the page instead of scrolling by itself.
    const paper = menu.closest<HTMLElement>(".overflow-y-auto")!;
    expect(paper).toHaveClass("max-sm:static", "max-sm:overflow-visible");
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
