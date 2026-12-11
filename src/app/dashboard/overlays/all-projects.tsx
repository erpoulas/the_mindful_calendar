import { CalendarClock, Flag, Plus, Trophy } from "lucide-react";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { BrowserLink } from "../browser-link";
import { softCardLinkClassName } from "./photo-page-styles";
import { ProgressRing } from "./project-folder-tabs";

const SECTION_HEADING_CLASSES = "font-heading text-xl tracking-wide text-amber-950/80 uppercase";

type ActiveProject = { id: string; title: string; tasksDone: number; tasksTotal: number; due: string | null };
type FinishedProject = { id: string; title: string; endGoal: string; summary: string };

/**
 * The "More" page: "+ New project", every project in progress (in the
 * order given, due soonest first), then the finished ones.
 */
export function AllProjects({ active, finished }: { active: ActiveProject[]; finished: FinishedProject[] }) {
  return (
    <div className="flex flex-col gap-5">
      <BrowserLink
        href={dashboardRoutes.newProject()}
        className="flex min-h-11 items-center gap-2 self-start rounded-full border border-dashed border-amber-900/30 px-4 text-sm font-medium transition hover:bg-white/60"
      >
        <Plus className="size-4" aria-hidden />
        New project
      </BrowserLink>

      <section className="flex flex-col gap-2.5">
        <h3 id="projects-in-progress" className={SECTION_HEADING_CLASSES}>
          In progress
        </h3>
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing in progress.</p>
        ) : (
          <ul aria-labelledby="projects-in-progress" className="flex flex-col gap-2.5">
            {active.map((project) => (
              <li key={project.id}>
                <BrowserLink href={dashboardRoutes.projects(project.id)} className={`${softCardLinkClassName} px-4 py-3`}>
                  <p className="font-heading text-xl tracking-wide uppercase wrap-anywhere">{project.title}</p>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {project.tasksTotal > 0 && (
                      <span className="flex items-center gap-1.5">
                        <ProgressRing done={project.tasksDone} total={project.tasksTotal} />
                        {project.tasksDone} of {project.tasksTotal} tasks
                      </span>
                    )}
                    {project.due && (
                      <span className="flex items-center gap-1.5">
                        <CalendarClock className="size-3.5 shrink-0 text-amber-600" aria-hidden />
                        Due {project.due}
                      </span>
                    )}
                  </p>
                </BrowserLink>
              </li>
            ))}
          </ul>
        )}
      </section>

      {finished.length > 0 && (
        <section className="flex flex-col gap-2.5">
          <h3 id="projects-finished" className={SECTION_HEADING_CLASSES}>
            Finished
          </h3>
          <ul aria-labelledby="projects-finished" className="flex flex-col gap-2.5">
            {finished.map((project) => (
              <li key={project.id}>
                <BrowserLink href={dashboardRoutes.projects(project.id)} className={`${softCardLinkClassName} px-4 py-3`}>
                  <p className="font-heading text-xl tracking-wide uppercase wrap-anywhere">{project.title}</p>
                  <p className="flex items-start gap-1.5 text-sm">
                    <Flag className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden />
                    {project.endGoal}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Trophy className="size-3 shrink-0 text-amber-600" aria-hidden />
                    {project.summary}
                  </p>
                </BrowserLink>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
