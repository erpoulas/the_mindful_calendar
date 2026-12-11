import { PanelSheet } from "../../panel-sheet";
import { JOURNAL_ART } from "../../overlays/journal-art";

// The popup's frame. It stays on screen while you move between its
// screens; page.tsx (behind loading.tsx) fills it.
export default function JournalsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelSheet open title="Journals" titlesByView={{ past: "Past pages", all: "All journals" }} backgroundImage={JOURNAL_ART}>
      {children}
    </PanelSheet>
  );
}
