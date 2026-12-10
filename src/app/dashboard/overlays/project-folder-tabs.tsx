import Link from "next/link";
import { Plus } from "lucide-react";
import { dashboardRoutes } from "@/lib/dashboard-routes";

// Manila folder tabs along the top of the sheet, like a filing folder: the
// open one is white and runs into the page below (its bottom border is
// white, over the sheet's edge line); the others sit behind it in manila.
const FOLDER_TAB_CLASSES =
  "relative -mb-px flex h-8 min-w-0 items-center gap-1.5 rounded-t-lg border border-amber-900/15 px-3 text-sm transition";
function folderTabClassName(open: boolean) {
  return `${FOLDER_TAB_CLASSES} ${
    open
      ? "z-10 border-b-white bg-white font-medium text-foreground"
      : "bg-[#f9e0a8] text-amber-950/70 hover:bg-[#f6d690] hover:text-amber-950"
  }`;
}

/**
 * A tiny ring that fills as a project's tasks get ticked off. Decorative:
 * the tab's hover text says the same in words.
 */
export function ProgressRing({ done, total }: { done: number; total: number }) {
  const percent = Math.round((done / total) * 100);
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0 -rotate-90" aria-hidden data-progress-ring={percent}>
      <circle cx="8" cy="8" r="6" fill="none" strokeWidth="2.5" className="stroke-amber-900/15" />
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        // pathLength makes the dash lengths percentages of the circle.
        pathLength={100}
        strokeDasharray={`${percent} 100`}
        className={percent > 0 ? "stroke-amber-500" : "stroke-transparent"}
      />
    </svg>
  );
}

export type FolderTabsOpen = { kind: "project"; id: string } | { kind: "new" } | { kind: "all" } | null;

/**
 * A tab for each project shown (the few due soonest), a "More" tab for the
 * page listing every project, finished ones too, and a "+" for a new one.
 * Each tab is one click, with nothing in between.
 */
export function ProjectFolderTabs({
  projects,
  showMore,
  open,
}: {
  projects: { id: string; title: string; tasksDone: number; tasksTotal: number }[];
  showMore: boolean;
  open: FolderTabsOpen;
}) {
  return (
    <nav aria-label="Projects" className="flex flex-wrap items-end gap-x-0.5 border-b border-amber-900/15">
      {projects.map((project) => {
        const isOpen = open?.kind === "project" && open.id === project.id;
        return (
          <Link
            key={project.id}
            href={dashboardRoutes.projects(project.id)}
            // Loads each tab while the popup is open, so switching is instant.
            prefetch
            title={
              project.tasksTotal > 0
                ? `${project.title} · ${project.tasksDone} of ${project.tasksTotal} tasks done`
                : project.title
            }
            aria-current={isOpen ? "page" : undefined}
            className={folderTabClassName(isOpen)}
          >
            {project.tasksTotal > 0 && <ProgressRing done={project.tasksDone} total={project.tasksTotal} />}
            {/* Long names end in "…"; hovering shows the whole name. */}
            <span className="max-w-[9rem] truncate">{project.title}</span>
          </Link>
        );
      })}
      {showMore && (
        <Link
          href={dashboardRoutes.allProjects()}
          prefetch
          aria-current={open?.kind === "all" ? "page" : undefined}
          className={folderTabClassName(open?.kind === "all")}
        >
          More
        </Link>
      )}
      <Link
        href={dashboardRoutes.newProject()}
        prefetch
        aria-label="New project"
        title="New project"
        aria-current={open?.kind === "new" ? "page" : undefined}
        className={folderTabClassName(open?.kind === "new")}
      >
        <Plus className="size-4" aria-hidden />
      </Link>
    </nav>
  );
}
