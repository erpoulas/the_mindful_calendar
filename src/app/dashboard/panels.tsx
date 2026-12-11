import Link from "next/link";
import Image from "next/image";
import { Minus } from "lucide-react";
import type { getWeeklyIntentionBreakdown, getWeeklyReviewStats } from "@/lib/dashboard";
import { togglePanelVisibilityAction } from "@/app/actions/dashboard";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { findIntentionColor } from "@/lib/intention-colors";
import {
  AFFIRMATION_INK_CLASS,
  AFFIRMATION_LABEL_CLASS,
} from "./overlays/affirmation-styles";
import { AuraPhoto } from "./overlays/affirmations-art";

type IntentionBreakdown = Awaited<ReturnType<typeof getWeeklyIntentionBreakdown>>;
type WeeklyReviewStats = Awaited<ReturnType<typeof getWeeklyReviewStats>>;

const UNTAGGED_COLOR = "#999999";
const DEFAULT_INTENTION_COLOR = "#4a6a99";

function PanelIcon({
  src,
  width,
  height,
}: {
  src: string;
  width: number;
  height: number;
}) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center">
      <Image src={src} alt="" width={width} height={height} className="h-auto max-h-10 w-auto max-w-10 object-contain" />
    </div>
  );
}

// The launcher panels that only open a popup. The sidebar draws them as
// desktop icons, two to a row, instead of full-width cards.
export const DESKTOP_ICON_PANEL_KEYS = ["projects", "quicklist", "journal", "dopamine"];

function PanelShell({
  panelKey,
  variant = "card",
  children,
}: {
  panelKey: string;
  /** "ownCard": the panel draws its own card, like today's affirmation. */
  variant?: "card" | "desktopIcon" | "ownCard";
  children: React.ReactNode;
}) {
  return (
    <div className={variant === "card" ? "relative rounded border p-3" : "relative"}>
      {/* Like rearranging apps on an iPhone: a small minus badge on the
          top-left corner, inside a see-through 44px tap area. */}
      <form
        action={togglePanelVisibilityAction.bind(null, panelKey)}
        className="absolute -top-5 -left-5 z-20 hidden group-data-[customizing=true]:block"
      >
        <button
          type="submit"
          aria-label="Hide this panel"
          title="Hide this panel"
          className="group/hide flex size-11 items-center justify-center"
        >
          <span className="flex size-5 items-center justify-center rounded-full bg-foreground/55 text-background shadow-sm backdrop-blur-sm transition-colors group-hover/hide:bg-foreground/75">
            <Minus className="size-3.5" strokeWidth={3} aria-hidden />
          </span>
        </button>
      </form>
      {children}
    </div>
  );
}

// Today's affirmation is a reminder, so it stands out from the other cards:
// the Affirmations popup's pink aura and berry handwriting, with its orchid
// tucked over the corner.
export function AffirmationPanel({
  affirmation,
}: {
  affirmation: { text: string; isOverride: boolean } | null;
}) {
  return (
    <PanelShell panelKey="affirmation" variant="ownCard">
      <Link
        href={dashboardRoutes.affirmations()}
        prefetch
        className={`group/affirmation relative mt-2 block ${AFFIRMATION_INK_CLASS}`}
      >
        <div className="relative overflow-hidden rounded-2xl shadow-[0_10px_24px_-12px_rgb(110_31_69/0.45)] ring-1 ring-white/70 transition group-hover/affirmation:shadow-[0_14px_28px_-12px_rgb(110_31_69/0.55)]">
          <AuraPhoto sizes="20rem" blurClassName="blur-[3px]" />
          <div className="relative flex min-h-36 flex-col justify-center gap-2 px-4 pt-5 pb-6">
            <div className={`pr-12 ${AFFIRMATION_LABEL_CLASS}`}>Today</div>
            <p
              className={`font-handwritten leading-[1.35] wrap-anywhere ${
                affirmation ? "text-2xl" : "text-xl opacity-70"
              }`}
            >
              {affirmation ? affirmation.text : "Write one for today"}
            </p>
          </div>
        </div>
        <Image
          src="/panel-art/positive-affirmations.png"
          alt=""
          width={736}
          height={685}
          className="pointer-events-none absolute -top-5 -right-2 w-16 rotate-12 drop-shadow-md transition-transform group-hover/affirmation:rotate-3"
        />
      </Link>
    </PanelShell>
  );
}

export function IntentionBreakdownPanel({ breakdown }: { breakdown: IntentionBreakdown }) {
  const segments = [
    ...breakdown.breakdown
      .filter((b) => b.count > 0)
      .map((b) => ({
        label: b.name,
        percent: b.percent,
        color: findIntentionColor(b.color)?.hex ?? DEFAULT_INTENTION_COLOR,
      })),
    ...(breakdown.untagged.count > 0
      ? [{ label: "Untagged", percent: breakdown.untagged.percent, color: UNTAGGED_COLOR }]
      : []),
  ];

  return (
    <PanelShell panelKey="breakdown">
      <Link href={dashboardRoutes.intentions()} prefetch className="block">
        <div className="mb-1 flex items-center gap-2">
          <PanelIcon src="/panel-art/time-this-week.png" width={360} height={360} />
          <div className="text-sm font-medium">Time this week, by intention</div>
        </div>
        {segments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events logged yet this week.</p>
        ) : (
          <>
            <div className="flex h-3 w-full overflow-hidden rounded bg-accent">
              {segments.map((segment) => (
                <div
                  key={segment.label}
                  style={{ width: `${segment.percent}%`, backgroundColor: segment.color }}
                  title={segment.label}
                />
              ))}
            </div>
            <ul className="mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {segments.map((segment) => (
                <li key={segment.label}>
                  {segment.label} {segment.percent}%
                </li>
              ))}
            </ul>
          </>
        )}
      </Link>
    </PanelShell>
  );
}

// A desktop icon: the picture with its name underneath and no box around it.
// Hovering or tabbing to it highlights the name like a selected file on an
// old computer desktop.
function DesktopIconLink({
  href,
  iconSrc,
  iconWidth,
  iconHeight,
  title,
}: {
  href: string;
  iconSrc: string;
  iconWidth: number;
  iconHeight: number;
  title: string;
}) {
  // prefetch loads the whole popup, data included, as soon as the dashboard
  // shows this panel (deployed app only), so a click opens it already
  // filled in. Its reads are stored (stored-reads.ts), so this is cheap.
  return (
    <Link
      href={href}
      prefetch
      className="group/icon flex flex-col items-center gap-1.5 rounded-md p-1 outline-none"
    >
      <div className="flex h-16 w-16 items-center justify-center transition-transform group-hover/icon:-translate-y-0.5 group-focus-visible/icon:-translate-y-0.5">
        <Image
          src={iconSrc}
          alt=""
          width={iconWidth}
          height={iconHeight}
          className="h-auto max-h-16 w-auto max-w-16 object-contain drop-shadow-[1px_2px_0_rgba(52,52,52,0.18)]"
        />
      </div>
      <span className="rounded-sm px-1.5 py-0.5 text-center text-xs leading-tight font-medium group-hover/icon:bg-[#cfe0ff] group-focus-visible/icon:bg-[#3d6bd9] group-focus-visible/icon:text-white">
        {title}
      </span>
    </Link>
  );
}

export function ProjectsPanel() {
  return (
    <PanelShell panelKey="projects" variant="desktopIcon">
      <DesktopIconLink
        href={dashboardRoutes.projects()}
        iconSrc="/panel-art/project-tracker-button.png"
        iconWidth={197}
        iconHeight={233}
        title="Project tracker"
      />
    </PanelShell>
  );
}

export function QuickListPanel() {
  return (
    <PanelShell panelKey="quicklist" variant="desktopIcon">
      <DesktopIconLink
        href={dashboardRoutes.quickLists()}
        iconSrc="/panel-art/quick-notes-button.png"
        iconWidth={253}
        iconHeight={228}
        title="Quick notes"
      />
    </PanelShell>
  );
}

export function JournalPanel() {
  return (
    <PanelShell panelKey="journal" variant="desktopIcon">
      <DesktopIconLink
        href={dashboardRoutes.journals()}
        iconSrc="/panel-art/journal-button.png"
        iconWidth={201}
        iconHeight={164}
        title="Journal"
      />
    </PanelShell>
  );
}

export function DopaminePanel() {
  return (
    <PanelShell panelKey="dopamine" variant="desktopIcon">
      <DesktopIconLink
        href={dashboardRoutes.dopamineMenu()}
        iconSrc="/panel-art/dopamine-tracker.png"
        iconWidth={144}
        iconHeight={100}
        title="Dopamine menu"
      />
    </PanelShell>
  );
}

export function WeeklyReviewPanel({ stats }: { stats: WeeklyReviewStats }) {
  return (
    <PanelShell panelKey="review">
      <div className="flex items-center gap-2">
        <PanelIcon src="/panel-art/weekly-review.png" width={697} height={664} />
        <div className="text-sm font-medium">Weekly review</div>
      </div>
      <ul className="mt-1 flex flex-col gap-0.5 text-xs text-muted-foreground">
        <li>{stats.intentionBreakdown.totalCount} events logged this week</li>
        <li>{stats.tasksCompleted} project tasks completed</li>
        <li>{stats.quickListItemsCompleted} quick list items checked off</li>
        <li>{stats.projectsCompleted} projects completed</li>
      </ul>
    </PanelShell>
  );
}
