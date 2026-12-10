"use client";

import { useEffect } from "react";
import Image, { getImageProps } from "next/image";
import { Drawer } from "@base-ui/react/drawer";
import { freezePage } from "@/lib/freeze-page";
import { cn } from "@/lib/utils";

const VIEWPORT_CLASSES = {
  side: "items-stretch justify-end",
  wide: "items-stretch justify-end",
  center: "items-center justify-center p-4",
};

const POPUP_CLASSES = {
  side: "h-full w-full sm:max-w-sm border-l transition-transform duration-300 data-ending-style:translate-x-full data-starting-style:translate-x-full",
  wide: "h-full w-full sm:max-w-3xl border-l transition-transform duration-300 data-ending-style:translate-x-full data-starting-style:translate-x-full",
  center:
    "w-full sm:max-w-lg max-h-[90vh] rounded-lg border transition-all duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
};

// A background photo becomes the popup's own shape — its rendered size (not
// a separately-computed CSS box) determines the panel's size, so there's a
// single source of truth and no rounding seam between "the box" and "the
// photo". No border either: the photo's own edge (with its baked-in drop
// shadow) is the panel's visual boundary, so an extra border line would just
// cut across it.
// Base UI's drawer can't find the scroll box from a touch that starts on an
// SVG, so it blocks that swipe; icons pass touches to their button instead.
const ICONS_IGNORE_TOUCH = "[&_svg]:pointer-events-none";

const IMAGE_POPUP_CLASSES = {
  // Centred top to bottom: on a narrow phone the photo can be shorter than the screen.
  side: "self-center transition-transform duration-300 data-ending-style:translate-x-full data-starting-style:translate-x-full",
  center:
    "transition-all duration-200 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0",
};

const IMAGE_CLASSES = {
  // Widths are set by imageWidth below.
  side: "block h-auto max-w-none select-none",
  center: "block h-auto max-w-none select-none",
};

/**
 * How wide the photo is drawn; its height follows, keeping its shape, so it
 * fits phones and small laptops as well as big monitors, never cut off.
 * A side photo is as tall as the screen, unless that would make it wider
 * than the screen (a phone), when it shrinks to the screen's width.
 * A center photo is shown at `scale` times its own size, but never wider or
 * taller than the screen (less the viewport's 1rem padding each side).
 * Heights use svh (the screen with Safari's toolbars showing), which stays
 * put; dvh changes as an iPhone's toolbars slide, resizing the popup mid-scroll.
 */
function imageWidth(art: PanelArt, size: "side" | "center") {
  const shape = art.width / art.height;
  if (size === "side") return `min(100vw, calc(100svh * ${shape}))`;
  const scale = art.scale ?? 1;
  return `min(${art.width * scale}px, calc(100vw - 2rem), calc((100svh - 2rem) * ${shape}))`;
}

/**
 * A photo used as a popup's background. `paperArea` says where its writable
 * paper sits, as percentages of the photo's size measured in from each
 * edge, leaving out see-through margins, shadows, the binding and clips.
 * The popup's scrolling content and scrollbar are kept inside that area.
 *
 * For lined paper, `ruledLines` gives the gap between two ruled lines, as a
 * percentage of the photo's height. The content then fills the paper from
 * the top (not centred) and gets a --paper-line CSS variable holding that
 * gap at the photo's current size, so rows sized with it (the checklist's)
 * sit on the lines. Set `paperArea.top` on a ruled line (or one gap above
 * the first) so the first row starts on one. It also gets --paper-text, a
 * font size that grows and shrinks with the lines, so the writing keeps the
 * same size on the paper whatever the photo's size on screen.
 *
 * `scale` (center popups) shows the photo bigger than its own pixel size
 * when the screen has room for it.
 *
 * `contentWidth` is how much of the paper's width the content may use, as a
 * percentage (75 by default, which leaves a calm margin; plain paper only).
 * Plain-paper content sits in the middle of the page top to bottom, unless
 * `alignTop` puts it at the top (for pages that fill up, like a journal's).
 */
export type PanelArt = {
  /** The photo. Not needed with `backdrop`, which draws the art instead. */
  src?: string;
  width: number;
  height: number;
  paperArea: { top: number; right: number; bottom: number; left: number };
  ruledLines?: { spacing: number };
  scale?: number;
  contentWidth?: number;
  alignTop?: boolean;
  /**
   * Where the header (back button) sits on the photo, in % from its top
   * left, when the writing area starts too far down for it (e.g. below
   * drawings). Without it the header tops the writing area.
   */
  headerAt?: { top: number; left: number };
  /**
   * Center popups: a band of plain frame (% in from the top and bottom) that
   * stretches. On phones the popup fills the screen and scrolls as one page,
   * and the band grows to fit the content. Keep `paperArea` and `headerAt`
   * outside it.
   */
  stretchRows?: { top: number; bottom: number };
  /**
   * On phones the popup fills the screen and scrolls as one
   * page, and this strip, cut from the photo `top`% down and `height`% tall,
   * repeats from there to the page's bottom (stretching would bend the ruled
   * lines). On lined art make it a whole number of lines tall.
   */
  repeatRows?: { src: string; top: number; height: number };
  /**
   * Phone pages: how much of the photo's width (%) is see-through on its
   * left. The art is widened to slide that strip off the screen, so the page
   * behind doesn't show down the side. Not for art with `headerAt`.
   */
  phoneTrimLeft?: number;
  /** The photo's plain colour, behind a phone page (see stretchRows). */
  backgroundColor?: string;
  /**
   * Center popups: art drawn in place of a photo (`width` and `height` still
   * give its shape). On phones the popup becomes a full-screen page that
   * scrolls over it, while it stays still behind, filling the screen.
   */
  backdrop?: React.ReactNode;
  /** Drawn over the art, e.g. a flower in its corner, placing itself; it scrolls with a phone page. */
  cornerPiece?: React.ReactNode;
  /** What scrolls off the paper's bottom edge fades out instead of being cut off. */
  fadeBottom?: boolean;
  /** Shows the title in the header, in this style, so it stays put while the paper scrolls. */
  titleClassName?: string;
};

// On a phone page the popup grows past the photo's height, so rows are
// measured in the photo's own height (--art-h), not the popup's.
function rowOffset(art: PanelArt, size: "side" | "center", percent: number) {
  return isPhonePage(art, size) ? `calc(var(--art-h) * ${percent / 100})` : `${percent}%`;
}

/** Whether the popup becomes a full-screen page on phones (see PHONE_PAGE_POPUP). */
function isPhonePage(art: PanelArt, size: "side" | "center") {
  return Boolean(art.repeatRows || (size === "center" && (art.stretchRows || art.backdrop)));
}

// Tiled down a phone page below the photo's own copy of the strip, which it
// covers. Served as is: the image optimizer's lossy blocks flatten each
// repeat's first rows, which shows as a line at every join.
function RepeatingArt({ art }: { art: PanelArt }) {
  const strip = art.repeatRows!;
  return (
    <div
      data-repeating-art
      aria-hidden
      className="pointer-events-none absolute bottom-0 left-0 w-(--art-w) bg-size-[100%_var(--strip-h)] max-sm:left-[var(--phone-art-left,0px)] sm:hidden"
      style={{
        top: `calc(var(--art-h) * ${strip.top / 100})`,
        backgroundImage: `url("${strip.src}")`,
        backgroundRepeat: "repeat-y",
        ["--strip-h" as string]: `calc(var(--art-h) * ${strip.height / 100})`,
      }}
    />
  );
}

// A CSS border image, so only the middle band stretches.
function StretchingArt({ art }: { art: PanelArt }) {
  const rows = art.stretchRows!;
  const { props } = getImageProps({ src: art.src!, alt: "", width: art.width, height: art.height });
  return (
    <div
      data-stretching-art
      aria-hidden
      // On phones it sits behind the content, as tall as the content.
      className="pointer-events-none h-(--art-h) w-(--art-w) max-sm:absolute max-sm:inset-0 max-sm:h-auto max-sm:w-auto"
      style={{
        borderStyle: "solid",
        borderWidth: 0,
        borderImageSource: `url("${props.src}")`,
        borderImageSlice: `${rows.top}% 0 ${rows.bottom}% 0 fill`,
        borderImageWidth: `calc(var(--art-h) * ${rows.top / 100}) 0 calc(var(--art-h) * ${rows.bottom / 100}) 0`,
        borderImageRepeat: "stretch",
      }}
    />
  );
}

function artSizeStyle(art: PanelArt, size: "side" | "center"): React.CSSProperties {
  return {
    ["--art-w" as string]: imageWidth(art, size),
    ["--art-h" as string]: `calc(var(--art-w) * ${art.height / art.width})`,
    ...(art.backgroundColor && { ["--art-bg" as string]: art.backgroundColor }),
    ...(art.phoneTrimLeft &&
      isPhonePage(art, size) && {
        ["--phone-art-w" as string]: `calc(100vw * ${100 / (100 - art.phoneTrimLeft)})`,
        ["--phone-art-left" as string]: `calc(var(--art-w) * ${-art.phoneTrimLeft / 100})`,
      }),
  };
}

// A phone page: the popup fills the screen and is itself the
// scroll box (iPhones wouldn't scroll a box inside it), and the paper joins
// the page, its margins taken from paperArea. It doesn't bounce past its
// ends, which would show the page behind. self-auto undoes a side photo's
// centring, which would shrink a fixed box to its content.
const PHONE_PAGE_POPUP =
  "max-sm:fixed max-sm:inset-0 max-sm:self-auto max-sm:overflow-y-auto max-sm:overflow-x-hidden max-sm:overscroll-none max-sm:bg-(--art-bg) max-sm:[--art-w:var(--phone-art-w,100vw)]!";
const PHONE_PAGE_FRAME = "max-sm:flex max-sm:min-h-full max-sm:flex-col";
const PHONE_PAGE_PAPER =
  "max-sm:static max-sm:flex-1 max-sm:overflow-visible max-sm:mt-(--paper-top) max-sm:mr-(--paper-right) max-sm:mb-(--paper-bottom) max-sm:ml-(--paper-left)";

// Written out in full so Tailwind finds them.
const FADE_BOTTOM = "[mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]";
const FADE_BOTTOM_WIDE = "sm:[mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]";
const FADE_SCREEN_BOTTOM_PHONE = "max-sm:[mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)]";

// Room below the last row of a page whose paper repeats, clear of an
// iPhone's home bar: two blank lines on lined paper.
function phonePageBottom(art: PanelArt, bottom: string) {
  if (art.ruledLines) return `calc(${bottom} + var(--paper-line) * 2)`;
  return art.repeatRows ? `calc(${bottom} + 3rem)` : bottom;
}

/** Where the paper sits on the photo; on a phone page, its margins (see PHONE_PAGE_PAPER). */
function paperStyle(art: PanelArt, size: "side" | "center"): React.CSSProperties {
  const edges = {
    top: rowOffset(art, size, art.paperArea.top),
    right: `${art.paperArea.right}%`,
    bottom: rowOffset(art, size, art.paperArea.bottom),
    left: `${art.paperArea.left}%`,
  };
  // With a trimmed left strip the art is wider than the screen, so the side
  // margins are measured on the art, the left one less the trimmed strip.
  const trim = art.phoneTrimLeft;
  return {
    ...edges,
    ...(isPhonePage(art, size) && {
      ["--paper-top" as string]: edges.top,
      ["--paper-right" as string]: trim ? `calc(var(--art-w) * ${art.paperArea.right / 100})` : edges.right,
      ["--paper-bottom" as string]: phonePageBottom(art, edges.bottom),
      ["--paper-left" as string]: trim ? `calc(var(--art-w) * ${(art.paperArea.left - trim) / 100})` : edges.left,
    }),
    ...paperLineStyle(art),
  };
}

/** Body text is this share of a ruled line's height (18px on a 48px line). */
const PAPER_TEXT_PER_LINE = 0.375;

/**
 * The --paper-line and --paper-text variables for lined art, measured from
 * the photo's height (--art-h), since a phone page's paper grows. On a small
 * screen the text stops shrinking at 14px so it stays readable.
 */
function paperLineStyle(art: PanelArt): React.CSSProperties {
  if (!art.ruledLines) return {};
  return {
    paddingBlock: 0,
    ["--paper-line" as string]: `calc(var(--art-h) * ${art.ruledLines.spacing / 100})`,
    ["--paper-text" as string]: `max(14px, calc(var(--paper-line) * ${PAPER_TEXT_PER_LINE}))`,
  };
}

export function Sheet({
  open,
  onOpenChange,
  title,
  hideVisibleTitle,
  size = "side",
  backgroundImage,
  headerStart,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  hideVisibleTitle?: boolean;
  size?: "side" | "wide" | "center";
  backgroundImage?: PanelArt;
  /** Shown at the left of the header, before the title (e.g. back/forward buttons). */
  headerStart?: React.ReactNode;
  children: React.ReactNode;
}) {
  const imageBacked =
    (size === "side" || size === "center") && backgroundImage;

  // No ✕: the header's Back button closes the popup from its first screen,
  // and the backdrop, a swipe or Escape still do too.
  const lined = Boolean(imageBacked && backgroundImage.ruledLines);
  const phonePage = Boolean(imageBacked && isPhonePage(backgroundImage, size));
  // What scrolls off the bottom fades out: the paper's edge, or a phone page's screen edge.
  const fade = imageBacked && backgroundImage.fadeBottom;

  // Only the popup scrolls while it's open (globals.css also hides the scrollbars behind).
  useEffect(() => (open ? freezePage() : undefined), [open]);

  // The photo already carries its own visual identity (folder, notebook,
  // clipboard), so photo-backed popups skip the redundant heading text.
  // Some popups also render their own heading in their content (e.g. the
  // event form) — those pass hideVisibleTitle to avoid a duplicate. Either
  // way the Drawer.Title stays in the DOM (sr-only) so the popup still has
  // an accessible name.
  const titleRow = (
    <div
      className={cn(
        "relative z-10 flex justify-end gap-4",
        // On lined paper the header takes exactly one line.
        lined ? "h-(--paper-line) shrink-0 items-center" : "items-start",
      )}
    >
      <div className="mr-auto flex items-center gap-3">
        {headerStart}
        <Drawer.Title
          className={
            imageBacked
              ? (backgroundImage.titleClassName ?? "sr-only")
              : hideVisibleTitle
                ? "sr-only"
                : "font-heading text-2xl tracking-wide uppercase"
          }
        >
          {title}
        </Drawer.Title>
      </div>
    </div>
  );

  return (
    <Drawer.Root
      open={open}
      onOpenChange={(next) => onOpenChange(next)}
      swipeDirection="right"
    >
      <Drawer.Portal>
        <Drawer.Backdrop className="fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 data-ending-style:opacity-0 data-starting-style:opacity-0">
          {/* A phone page's drawn art fills the screen behind it, and fades with it on close. */}
          {phonePage && backgroundImage?.backdrop && (
            <div aria-hidden className="absolute inset-0 sm:hidden">
              {backgroundImage.backdrop}
            </div>
          )}
        </Drawer.Backdrop>
        <Drawer.Viewport
          className={cn("fixed inset-0 z-50 flex", VIEWPORT_CLASSES[size])}
        >
          {/* data-popup-open freezes the page behind (globals.css). */}
          {imageBacked ? (
            <Drawer.Popup
              data-popup-open
              // No outline when focus falls back to the popup (e.g. after an
              // edit box closes), like the plain popup below.
              className={cn(
                "isolate relative outline-none",
                ICONS_IGNORE_TOUCH,
                IMAGE_POPUP_CLASSES[size],
                phonePage && PHONE_PAGE_POPUP,
                phonePage && fade && FADE_SCREEN_BOTTOM_PHONE,
              )}
              style={artSizeStyle(backgroundImage, size)}
            >
              <div className={cn("relative", phonePage && PHONE_PAGE_FRAME)}>
                {backgroundImage.backdrop ? (
                  <div aria-hidden className="pointer-events-none relative h-(--art-h) w-(--art-w) max-sm:hidden">
                    {backgroundImage.backdrop}
                  </div>
                ) : backgroundImage.stretchRows && phonePage ? (
                  <StretchingArt art={backgroundImage} />
                ) : (
                  <>
                  <Image
                    src={backgroundImage.src!}
                    alt=""
                    width={backgroundImage.width}
                    height={backgroundImage.height}
                    aria-hidden
                    // The art is the popup's shape, so load it the moment the
                    // popup opens instead of lazily, or it pops in afterwards.
                    loading="eager"
                    fetchPriority="high"
                    className={cn(
                      "pointer-events-none",
                      IMAGE_CLASSES[size],
                      // At the page's top, behind the paper's margins.
                      phonePage && "max-sm:absolute max-sm:inset-x-0 max-sm:top-0 max-sm:left-[var(--phone-art-left,0px)]",
                      // Below the strip's top only the strip shows: the photo's
                      // own rows there could peek through its see-through parts.
                      phonePage && backgroundImage.repeatRows && "max-sm:[clip-path:inset(0_0_var(--photo-cut)_0)]",
                    )}
                    style={{
                      width: "var(--art-w)",
                      ...(backgroundImage.repeatRows && {
                        ["--photo-cut" as string]: `calc(${100 - backgroundImage.repeatRows.top}% - 2px)`,
                      }),
                    }}
                  />
                  {phonePage && backgroundImage.repeatRows && <RepeatingArt art={backgroundImage} />}
                  </>
                )}
                {backgroundImage.headerAt && (
                  <div
                    className="absolute z-20"
                    style={{
                      top: rowOffset(backgroundImage, size, backgroundImage.headerAt.top),
                      left: `${backgroundImage.headerAt.left}%`,
                    }}
                  >
                    {titleRow}
                  </div>
                )}
                {backgroundImage.cornerPiece}
                {/* The popup is exactly the photo's size, so percentages
                    here line up with the photo's pixels at any screen size. */}
                <div
                  className={cn(
                    // Photo popups only ever scroll up and down; long text wraps instead.
                    "absolute z-10 flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain text-popover-foreground",
                    lined ? "px-2" : "gap-4 p-4 sm:p-6",
                    phonePage && PHONE_PAGE_PAPER,
                    fade && "pb-6",
                    fade && (phonePage ? FADE_BOTTOM_WIDE : FADE_BOTTOM),
                  )}
                  style={paperStyle(backgroundImage, size)}
                >
                  {!backgroundImage.headerAt && titleRow}
                  <div
                    className={cn(
                      "flex w-full min-w-0 flex-1 flex-col",
                      // Phones use the paper's full width; bigger screens keep a margin.
                      lined ? "" : "mx-auto sm:max-w-(--content-width)",
                      !lined && !backgroundImage.alignTop && "justify-center",
                    )}
                    style={lined ? undefined : { ["--content-width" as string]: `${backgroundImage.contentWidth ?? 75}%` }}
                  >
                    <Drawer.Content className="flex flex-col gap-4">{children}</Drawer.Content>
                  </div>
                </div>
              </div>
            </Drawer.Popup>
          ) : (
            <Drawer.Popup
              data-popup-open
              className={cn(
                "isolate relative flex flex-col gap-4 overflow-y-auto overscroll-contain border-border bg-popover p-6 text-popover-foreground shadow-lg outline-none",
                ICONS_IGNORE_TOUCH,
                POPUP_CLASSES[size],
              )}
            >
              {titleRow}
              <Drawer.Content className="relative z-10 flex flex-1 flex-col">
                {children}
              </Drawer.Content>
            </Drawer.Popup>
          )}
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
