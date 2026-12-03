"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  placeTourCard,
  tourScrollAmount,
  TOUR_PARAM,
  TOUR_START_VALUE,
  TOUR_STEPS,
  withoutTourParam,
} from "@/lib/guided-tour";

type Box = { top: number; left: number; width: number; height: number };

/** How far the highlight reaches past the element it points at. */
const HIGHLIGHT_PADDING = 6;

/**
 * The guided tour (steps in src/lib/guided-tour.ts), started by
 * /dashboard?tour=start. The param is dropped at once, so a reload doesn't
 * restart it.
 */
export function GuidedTour() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [stepIndex, setStepIndex] = useState<number | null>(null);

  // Strings, not the params object, so a plain re-render doesn't restart it.
  const startRequested = searchParams.get(TOUR_PARAM) === TOUR_START_VALUE;
  const addressWithoutTour = withoutTourParam(pathname, searchParams.toString());
  useEffect(() => {
    if (!startRequested) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStepIndex(0);
    router.replace(addressWithoutTour, { scroll: false });
  }, [startRequested, addressWithoutTour, router]);

  if (stepIndex === null) return null;
  return <TourStepCard key={stepIndex} stepIndex={stepIndex} onGoTo={setStepIndex} />;
}

function TourStepCard({ stepIndex, onGoTo }: { stepIndex: number; onGoTo: (index: number | null) => void }) {
  const step = TOUR_STEPS[stepIndex];
  const isLast = stepIndex === TOUR_STEPS.length - 1;
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [target, setTarget] = useState<Box | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  const close = useCallback(() => onGoTo(null), [onGoTo]);
  const next = useCallback(() => onGoTo(isLast ? null : stepIndex + 1), [isLast, onGoTo, stepIndex]);
  const back = useCallback(() => onGoTo(Math.max(0, stepIndex - 1)), [onGoTo, stepIndex]);

  // Re-measured on resize and scroll.
  useLayoutEffect(() => {
    function measure() {
      const element = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null;
      const rect = element?.getBoundingClientRect();
      const box = rect && rect.width > 0 && rect.height > 0 ? toBox(rect) : null;
      setTarget(box);
      const card = cardRef.current;
      if (card) {
        setPosition(
          placeTourCard(
            box && pad(box),
            { width: card.offsetWidth, height: card.offsetHeight },
            { width: window.innerWidth, height: window.innerHeight },
          ),
        );
      }
    }
    measure();
    // Phones stack the page, so bring the step's element into view; the
    // scroll then re-measures. A laptop's page doesn't scroll, so it stays put.
    const element = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null;
    const card = cardRef.current;
    const rect = element?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0 && card) {
      const scrollBy = tourScrollAmount(
        pad(toBox(rect)),
        { width: card.offsetWidth, height: card.offsetHeight },
        { width: window.innerWidth, height: window.innerHeight },
      );
      if (scrollBy !== 0) window.scrollBy({ top: scrollBy, behavior: "smooth" });
    }
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step.target]);

  useEffect(() => {
    nextRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
      else if (event.key === "ArrowRight") next();
      else if (event.key === "ArrowLeft") back();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [back, close, next]);

  const highlight = target && pad(target);

  return (
    // Covers the page, so nothing behind it is clicked by mistake mid-tour.
    <div className="fixed inset-0 z-[100]">
      {highlight ? (
        <div
          aria-hidden
          data-testid="tour-highlight"
          className="pointer-events-none absolute rounded-xl shadow-[0_0_0_9999px_rgb(0_0_0/0.45)] ring-2 ring-white/80 transition-all duration-300"
          style={highlight}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-black/45" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        className="absolute flex w-80 flex-col gap-3 rounded-xl border bg-popover p-5 text-popover-foreground shadow-xl transition-[top,left] duration-300"
        // Hidden until placed, so it doesn't flash in the corner first.
        style={position ?? { top: 0, left: 0, visibility: "hidden" }}
      >
        <p className="text-xs text-muted-foreground">
          {stepIndex + 1} of {TOUR_STEPS.length}
        </p>
        <h2 id="tour-title" className="font-heading text-2xl tracking-wide uppercase">
          {step.title}
        </h2>
        <p id="tour-body" className="text-sm">
          {step.body}
        </p>
        <div className="flex items-center gap-2 pt-1">
          {!isLast && (
            <button type="button" onClick={close} className="mr-auto text-sm text-muted-foreground underline">
              Skip tour
            </button>
          )}
          {stepIndex > 0 && (
            <Button type="button" variant="outline" size="sm" onClick={back} className={isLast ? "mr-auto" : ""}>
              Back
            </Button>
          )}
          <Button ref={nextRef} type="button" size="sm" onClick={next}>
            {isLast ? "Done" : "Next"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function toBox(rect: DOMRect): Box {
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
}

function pad(box: Box): Box {
  return {
    top: box.top - HIGHLIGHT_PADDING,
    left: box.left - HIGHLIGHT_PADDING,
    width: box.width + HIGHLIGHT_PADDING * 2,
    height: box.height + HIGHLIGHT_PADDING * 2,
  };
}
