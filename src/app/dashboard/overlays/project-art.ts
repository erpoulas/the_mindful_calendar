import type { PanelArt } from "@/components/ui/sheet";

/** The Project tracker popup's manila folder. */
export const PROJECT_ART: PanelArt = {
  src: "/panel-art/project-tracker-side-popup.png",
  width: 863,
  height: 1108,
  // The white sheet, right of the folder's yellow tab.
  paperArea: { top: 2.2, right: 0.5, bottom: 0.5, left: 11.6 },
  // Rows 560-999 of the photo (below the tab's notch), repeated down a phone
  // page. The photo is slightly tilted and brightens downwards, so the strip
  // is straightened and evened out, and its last rows blend into the rows
  // above row 560, so each join is seamless.
  repeatRows: { src: "/panel-art/project-folder-repeat.png", top: (560 / 1108) * 100, height: (440 / 1108) * 100 },
  // On a phone page, the see-through strip left of the yellow edge (55px of
  // 863) goes off-screen, and the photo's shadowy top rows sit on paper grey.
  phoneTrimLeft: (55 / 863) * 100,
  backgroundColor: "#eeeeee",
};
