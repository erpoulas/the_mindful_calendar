"use client";

import { useEffect } from "react";

/** How long a scrollbar stays visible after the last scroll. */
export const SCROLLBAR_LINGER_MS = 1000;

/**
 * Scrollbars are invisible until needed (see the scrollbar rules in
 * globals.css). Hovering shows one through CSS alone; this covers
 * scrolling without hovering (the keyboard, or a trackpad over a popup
 * that just opened) by marking whatever is scrolling with data-scrolling
 * until it has been still for a moment. Renders nothing.
 */
export function ScrollbarReveal() {
  useEffect(() => {
    const timers = new Map<Element, number>();

    // Scroll events don't bubble, but listening in the capture phase on the
    // document still hears every element's scrolling.
    function markScrolling(event: Event) {
      const scrolled = event.target instanceof Element ? event.target : document.documentElement;
      scrolled.setAttribute("data-scrolling", "");
      window.clearTimeout(timers.get(scrolled));
      timers.set(
        scrolled,
        window.setTimeout(() => {
          scrolled.removeAttribute("data-scrolling");
          timers.delete(scrolled);
        }, SCROLLBAR_LINGER_MS),
      );
    }

    document.addEventListener("scroll", markScrolling, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", markScrolling, { capture: true });
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return null;
}
