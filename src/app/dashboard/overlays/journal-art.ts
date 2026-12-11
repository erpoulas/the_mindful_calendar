import type { PanelArt } from "@/components/ui/sheet";

/** The Journals popup's spiral notebook. */
export const JOURNAL_ART: PanelArt = {
  src: "/panel-art/side-popup-journal.png",
  width: 818,
  height: 1099,
  // The cream page: right of the spiral, inside the page edges.
  paperArea: { top: 4.5, right: 2.2, bottom: 4, left: 12.2 },
  // Most of the page's width, so the writing box has room, starting at the
  // top of the page rather than floating in the middle.
  contentWidth: 92,
  alignTop: true,
  // Rows 738-982 of the photo (5 evenly spaced spiral rings, cut between
  // rings), repeated down a phone page. Its last rows blend into the rows
  // above row 738, so each join is seamless.
  repeatRows: { src: "/panel-art/journal-repeat.png", top: (738 / 1099) * 100, height: (245 / 1099) * 100 },
};

/** One row of a list in the Journals popup (past pages, every journal). */
export const JOURNAL_ROW_CLASS =
  "block w-full rounded-xl border border-amber-900/10 bg-white/55 px-3 py-2 text-left transition hover:bg-white";
