import { PanelSheet } from "../../panel-sheet";
import { PROJECT_ART } from "../../overlays/project-art";

// The popup's frame. It stays on screen while you move between its
// screens; page.tsx (behind loading.tsx) fills it.
export default function ProjectsLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelSheet open title="Projects" titlesByView={{ new: "New project", finished: "Finished projects" }}
      backgroundImage={PROJECT_ART}>
      {children}
    </PanelSheet>
  );
}
