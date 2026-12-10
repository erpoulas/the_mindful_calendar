import type { PanelArt } from "@/components/ui/sheet";
import { PanelSheet } from "../../panel-sheet";
import { AFFIRMATION_INK_CLASS } from "../../overlays/affirmation-styles";

const AFFIRMATIONS_ART: PanelArt = {
  // The user's pink aura photo as a rounded card, with the orchid (the
  // sidebar icon) over its top-right corner, poking past the edge.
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
};

// The popup's frame. It stays on screen while you move between its
// screens; page.tsx (behind loading.tsx) fills it. Everything on the card
// is in one deep berry, which reads on every part of the pink.
export default function AffirmationsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelSheet open size="center" singleScreen title="Affirmations" backgroundImage={AFFIRMATIONS_ART}>
      <div className={AFFIRMATION_INK_CLASS}>{children}</div>
    </PanelSheet>
  );
}
