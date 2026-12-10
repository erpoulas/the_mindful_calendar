import type { PanelArt } from "@/components/ui/sheet";

/** The gap between two ruled lines, as a % of the photo's height. */
const LINE_GAP = 4.806;

/** The Quick notes popup's clipped sheet of ruled paper. */
export const QUICK_NOTES_ART: PanelArt = {
  src: "/panel-art/quick-notes-pop-up.png",
  width: 614,
  height: 996,
  // The ruled sheet, right of the punch holes where the lines start. Its top
  // edge sits one line above the first ruled line (at 19.98%), so the
  // popup's rows line up with the ruled lines.
  paperArea: { top: 15.17, right: 4.5, bottom: 0.4, left: 13 },
  ruledLines: { spacing: LINE_GAP },
  // Rows 448-830 of the photo (8 lines), repeated down a phone page. Its left
  // edge is stretched 1.2% so 5 punch holes space evenly across joins, and its
  // last 2 lines blend into the rows above row 448, so each join is seamless.
  repeatRows: { src: "/panel-art/quick-notes-repeat.png", top: (448 / 996) * 100, height: 8 * LINE_GAP },
  // 30% bigger than the photo's own size when the screen has room.
  scale: 1.3,
};
