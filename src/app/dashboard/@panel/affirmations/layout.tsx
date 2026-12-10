import { PanelSheet } from "../../panel-sheet";
import { AFFIRMATION_INK_CLASS } from "../../overlays/affirmation-styles";
import { AFFIRMATIONS_ART } from "../../overlays/affirmations-art";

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
