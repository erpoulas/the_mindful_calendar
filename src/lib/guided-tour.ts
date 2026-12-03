// The guided tour's steps (shown by src/app/dashboard/guided-tour.tsx).
// Keep them current when the features they describe change (see AGENTS.md).
// A step points at the element marked data-tour="<target>", or is centred
// when it has none or its element isn't showing.

export type TourStep = {
  /** The data-tour mark of the element to point at; none for a centred step. */
  target?: string;
  title: string;
  body: string;
};

export const TOUR_STEPS: readonly TourStep[] = [
  {
    title: "Welcome to The Mindful Planner",
    body: "A calendar built around your intentions: the few big things you care about, like Health or Family. Here's a quick look around.",
  },
  {
    target: "panel-breakdown",
    title: "Your intentions",
    body: "Every event, project and journal entry counts toward an intention, and this shows where your week's time went. Click it to add or change your intentions.",
  },
  {
    target: "calendar",
    title: "Your week",
    body: "Events take the colour of their intention. Click one to change it, or drag it to another time (on a phone, press and hold first).",
  },
  {
    target: "new-event",
    title: "Plan something",
    body: "Add an event and pick the intentions it serves. Journal entries and project work show up on the calendar too.",
  },
  {
    target: "post-its",
    title: "Post-its",
    body: "Jot down things to do that don't have a time yet. When you're ready, drag one onto the calendar to schedule it. They're kept as a list in Quick notes too.",
  },
  {
    target: "panel-projects",
    title: "Projects",
    body: "Goals with steps, like running a 5K. See how far along you are, tick off tasks and schedule the next one.",
  },
  {
    target: "sidebar",
    title: "More to explore",
    body: "Quick notes for lists, a journal with prompts, a dopamine menu for when you need a lift, and a daily affirmation. Rearrange or hide these with Customize panels.",
  },
  {
    target: "account-settings",
    title: "You're all set",
    body: "Replay this tour any time from Account settings.",
  },
];

type Box = { top: number; left: number; width: number; height: number };
type Size = { width: number; height: number };

/** Space kept between the card and the highlighted element, and from the screen's edges. */
const GAP = 12;
const MARGIN = 16;

/** Under the element if it fits, else above, right, left, or centred; always on screen. */
export function placeTourCard(target: Box | null, card: Size, viewport: Size): { top: number; left: number } {
  const clampLeft = (left: number) => Math.min(Math.max(left, MARGIN), viewport.width - card.width - MARGIN);
  const clampTop = (top: number) => Math.min(Math.max(top, MARGIN), viewport.height - card.height - MARGIN);
  const centred = {
    top: Math.max(MARGIN, (viewport.height - card.height) / 2),
    left: Math.max(MARGIN, (viewport.width - card.width) / 2),
  };
  if (!target) return centred;

  const below = target.top + target.height + GAP;
  if (below + card.height + MARGIN <= viewport.height) return { top: below, left: clampLeft(target.left) };

  const above = target.top - GAP - card.height;
  if (above >= MARGIN) return { top: above, left: clampLeft(target.left) };

  const right = target.left + target.width + GAP;
  if (right + card.width + MARGIN <= viewport.width) return { top: clampTop(target.top), left: right };

  const left = target.left - GAP - card.width;
  if (left >= MARGIN) return { top: clampTop(target.top), left };

  return centred;
}

/**
 * How far to scroll the page so the element shows with room for the card
 * (on phones the page scrolls). 0 when it already does; otherwise it brings
 * the element to the top of the screen.
 */
export function tourScrollAmount(target: Box, card: Size, viewport: Size): number {
  const bottom = target.top + target.height;
  const showing = target.top >= MARGIN && bottom <= viewport.height - MARGIN;
  const cardFits =
    bottom + GAP + card.height + MARGIN <= viewport.height ||
    target.top - GAP - card.height >= MARGIN ||
    target.left + target.width + GAP + card.width + MARGIN <= viewport.width ||
    target.left - GAP - card.width >= MARGIN;
  return showing && cardFits ? 0 : target.top - MARGIN;
}

/** The query string that starts the tour on the calendar page. */
export const TOUR_PARAM = "tour";
export const TOUR_START_VALUE = "start";

/** The address with the tour param removed and other params kept. */
export function withoutTourParam(pathname: string, search: string) {
  const params = new URLSearchParams(search);
  params.delete(TOUR_PARAM);
  const rest = params.toString();
  return rest ? `${pathname}?${rest}` : pathname;
}
