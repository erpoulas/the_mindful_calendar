let frozenCount = 0;
let letGo: (() => void) | null = null;

/**
 * Pins the page where it is, so nothing behind a popup scrolls, and returns
 * the function that lets it go and puts it back where it was. Pinning works
 * on iPhones, which ignore `overflow: hidden` once Safari's toolbar has
 * collapsed. Popups open on top of each other share one freeze.
 */
export function freezePage(): () => void {
  frozenCount += 1;
  if (frozenCount === 1) {
    const { body } = document;
    const scrollY = window.scrollY;
    const savedStyle = body.style.cssText;
    Object.assign(body.style, { position: "fixed", top: `${-scrollY}px`, left: "0", right: "0" });
    letGo = () => {
      body.style.cssText = savedStyle;
      window.scrollTo(0, scrollY);
    };
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    frozenCount -= 1;
    if (frozenCount === 0) {
      letGo?.();
      letGo = null;
    }
  };
}
