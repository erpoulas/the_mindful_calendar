import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { freezePage } from "@/lib/freeze-page";

describe("freezePage", () => {
  let scrollTo: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    document.body.style.cssText = "color: red";
    Object.defineProperty(window, "scrollY", { value: 300, configurable: true });
    scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  afterEach(() => {
    scrollTo.mockRestore();
  });

  it("pins the page where it was scrolled to, so it can't scroll", () => {
    const unfreeze = freezePage();
    expect(document.body.style.position).toBe("fixed");
    // Pinned 300px up, so what was on screen stays on screen.
    expect(document.body.style.top).toBe("-300px");
    unfreeze();
  });

  it("lets go and scrolls back to the same spot", () => {
    freezePage()();
    expect(document.body.style.cssText).toBe("color: red;");
    expect(scrollTo).toHaveBeenCalledWith(0, 300);
  });

  it("stays frozen until the last of two popups closes", () => {
    const unfreezeFirst = freezePage();
    const unfreezeSecond = freezePage();
    unfreezeSecond();
    expect(document.body.style.position).toBe("fixed");
    // Calling the same one twice doesn't count twice.
    unfreezeSecond();
    expect(document.body.style.position).toBe("fixed");
    unfreezeFirst();
    expect(document.body.style.position).toBe("");
  });
});
