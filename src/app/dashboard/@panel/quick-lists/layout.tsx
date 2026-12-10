import { PanelSheet } from "../../panel-sheet";
import { QUICK_NOTES_ART } from "../../overlays/quick-notes-art";

// The popup's frame. It stays on screen while you move between its
// screens; page.tsx (behind loading.tsx) fills it.
export default function QuickListsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelSheet open size="center"
      title="Quick Lists"
      titlesByView={{ all: "All lists" }}
      backgroundImage={QUICK_NOTES_ART}>
      {children}
    </PanelSheet>
  );
}
