import Image from "next/image";
import type { PanelArt } from "@/components/ui/sheet";
import { AFFIRMATION_INK_CLASS } from "./affirmation-styles";

/**
 * The user's aura photo, zoomed to fill its box (its parent, which clips it)
 * without changing its shape. It is small (640px wide), so a blur hides the
 * grain of enlarging it, and the scale keeps the blur's soft edges outside.
 * The popup and the sidebar's "Today" card both use it. To stretch the arc to
 * a tall box's shape instead (an older look), use object-fill.
 */
export function AuraPhoto({ sizes, blurClassName }: { sizes: string; blurClassName: string }) {
  return (
    <Image
      src="/panel-art/affirmation-aura.jpg"
      alt=""
      fill
      sizes={sizes}
      loading="eager"
      className={`scale-110 object-cover ${blurClassName}`}
    />
  );
}

function Aura() {
  return (
    <div className="absolute inset-0 overflow-hidden sm:rounded-[1.5rem]">
      <AuraPhoto sizes="(max-width: 640px) 100vw, 36rem" blurClassName="blur-[8px]" />
    </div>
  );
}

// The orchid (the sidebar icon), tilted like the sidebar card's. It pokes
// past the card's corner on bigger screens, and fits inside a phone's.
function Orchid() {
  return (
    <Image
      src="/panel-art/positive-affirmations.png"
      alt=""
      aria-hidden
      width={736}
      height={685}
      loading="eager"
      className="pointer-events-none absolute z-20 rotate-12 drop-shadow-md max-sm:top-2 max-sm:right-2.5 max-sm:w-[36%] sm:-top-[1.25%] sm:-right-[8.5%] sm:w-[43%]"
    />
  );
}

/**
 * The Affirmations popup's card, drawn from the aura photo and the orchid.
 * The older pre-made card picture is kept in public/panel-art/affirmations-card.png.
 */
export const AFFIRMATIONS_ART: PanelArt = {
  // The card's shape; the old card picture's, without its see-through margins.
  width: 1012,
  height: 1800,
  backdrop: <Aura />,
  cornerPiece: <Orchid />,
  // Below the orchid, so nothing scrolls under it.
  paperArea: { top: 20.2, right: 2.9, bottom: 3.7, left: 3.3 },
  contentWidth: 92,
  alignTop: true,
  // Today and the list scroll together, like the Dopamine Menu, fading at the bottom.
  fadeBottom: true,
  // Back and the title sit beside the orchid and stay put.
  headerAt: { top: 4.4, left: 3.3 },
  titleClassName: `${AFFIRMATION_INK_CLASS} pl-1 font-handwritten text-2xl sm:text-4xl sm:[@media(max-height:760px)]:text-3xl`,
  scale: 0.5625,
};
