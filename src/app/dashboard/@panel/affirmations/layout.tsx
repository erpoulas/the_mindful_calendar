import type { PanelArt } from "@/components/ui/sheet";
import { PanelSheet } from "../../panel-sheet";
import { AFFIRMATION_INK_CLASS } from "../../overlays/affirmation-styles";

const AFFIRMATIONS_ART: PanelArt = {
  // The user's pink aura photo as a rounded card, with the orchid (the
  // sidebar icon) over its top-right corner, poking past the edge.
  src: "/panel-art/affirmations-card.png",
  width: 1104,
  height: 1890,
  // The card, below the back button and clear of the orchid's petals.
  paperArea: { top: 15, right: 11, bottom: 4, left: 3 },
  contentWidth: 92,
  alignTop: true,
  // The title and today's card stay put; the list scrolls inside its card.
  fillHeight: true,
  // Back sits in the card's top-left corner.
  headerAt: { top: 6, left: 3 },
  scale: 0.56,
};

// The popup's frame. It stays on screen while you move between its
// screens; page.tsx (behind loading.tsx) fills it. Everything on the card
// is in one deep berry, which reads on every part of the pink.
export default function AffirmationsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelSheet open size="center" singleScreen title="Affirmations" backgroundImage={AFFIRMATIONS_ART}>
      <div className={`${AFFIRMATION_INK_CLASS} flex flex-col sm:min-h-0 sm:flex-1`}>{children}</div>
    </PanelSheet>
  );
}
