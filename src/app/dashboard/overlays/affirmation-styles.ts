import type { PanelArt } from "@/components/ui/sheet";

// The Affirmations look, shared by the popup and the sidebar's "Today" card:
// deep berry ink (it reads on every part of the pink aura) and frosted-glass
// panels over the aura.

export const AFFIRMATION_INK_CLASS = "text-[#6e1f45]";

/** A small spaced-out label, like "TODAY", above a block. */
export const AFFIRMATION_LABEL_CLASS = "text-[11px] font-semibold tracking-[0.2em] uppercase opacity-75";

export const AFFIRMATION_GLASS_CLASS =
  "rounded-3xl bg-white/40 shadow-[0_10px_30px_-12px_rgb(110_31_69/0.35)] ring-1 ring-white/70 backdrop-blur-md";

/** The popup's card: the user's pink aura photo, with the orchid (the sidebar icon) poking past its top-right corner. */
export const AFFIRMATIONS_ART: PanelArt = {
  src: "/panel-art/affirmations-card.png",
  width: 1104,
  height: 1890,
  // Below the orchid's lowest petal, so nothing scrolls under it.
  paperArea: { top: 24, right: 11, bottom: 4, left: 3 },
  contentWidth: 92,
  alignTop: true,
  // Today and the list scroll together, like the Dopamine Menu, fading at the bottom.
  fadeBottom: true,
  // Back and the title sit beside the orchid and stay put.
  headerAt: { top: 9, left: 3 },
  titleClassName: `${AFFIRMATION_INK_CLASS} pl-1 font-handwritten text-2xl sm:text-4xl sm:[@media(max-height:760px)]:text-3xl`,
  scale: 0.56,
  // On phones the card fills the screen and the aura below the orchid grows
  // with the list, so the whole page scrolls (iPhones don't reliably scroll a
  // box inside the card). The card's soft pink fills around its corners.
  stretchRows: { top: 30, bottom: 8 },
  backgroundColor: "#fde3e8",
  // The card is 92% of the photo (the orchid pokes past it), so it fills the width.
  phoneWidth: 109,
};
