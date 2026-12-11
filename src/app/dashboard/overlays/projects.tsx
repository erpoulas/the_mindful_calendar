"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Flag, Trophy } from "lucide-react";
import { scheduleProjectTaskNowAction } from "@/app/actions/schedule-now";
import { getWeekRange } from "@/lib/calendar-week";
import { calendarEventHref, dashboardRoutes } from "@/lib/dashboard-routes";
import { findIntentionColor } from "@/lib/intention-colors";
import { intentionsQuery } from "@/lib/intentions-store";
import { dueDateInputValue, formatDueDate, sortByDueSoonest } from "@/lib/project-due-date";
import {
  describeLastWorked,
  describeSession,
  formatDuration,
  pickSessions,
  summarizeProjectTime,
  wholeDaysBetween,
} from "@/lib/project-progress";
import type { StoredProject } from "@/lib/projects-board";
import { projectSessionsQuery, projectsQuery, type ProjectSession } from "@/lib/projects-store";
import { pickTabs, RECENT_TAB_COUNT } from "@/lib/recent-tabs";
import { toWallClockDate } from "@/lib/wall-clock";
import { showAddress } from "../browser-link";
import { useClosePanel } from "../panel-sheet";
import { PanelLoading } from "../panel-loading";
import { AllProjects } from "./all-projects";
import { Checklist } from "./checklist";
import { EditableName } from "./editable-name";
import { ProjectIntentionChips, type IntentionChoice } from "./intention-chips";
import { ScheduleIconLink, StartNowButton } from "./item-actions";
import { NewProjectForm } from "./new-project-form";
import { pageHeadingClassName } from "./photo-page-styles";
import { PopupEmptyState } from "./popup-empty-state";
import { ProjectDueDate } from "./project-due-date";
import { type FolderTabsOpen, ProjectFolderTabs } from "./project-folder-tabs";
import { ProjectSessions } from "./project-sessions";
import { ProjectStatusControls } from "./project-status";
import { useProjectSaves } from "./use-project-saves";

type Session = ProjectSession;

type Clock = { now: Date; weekStart: Date; weekEnd: Date };

const textOf = (formData: FormData, field = "text") => String(formData.get(field) ?? "").trim();

/** Minutes put into one project, this week and in all. */
function timeFor(projectId: string, sessions: Session[], clock: Clock) {
  return summarizeProjectTime(
    sessions.filter((session) => session.projectId === projectId),
    clock,
  );
}

/** The project's last two and next two sessions, as lines that open each event. */
function sessionListFor(projectId: string, sessions: Session[], now: Date, use24HourClock: boolean) {
  const { recent, upcoming } = pickSessions(
    sessions.filter((session) => session.projectId === projectId),
    now,
  );
  const toLine = (kind: "recent" | "upcoming") => (session: Session) => ({
    id: session.id,
    label: describeSession(session, kind, use24HourClock),
    href: calendarEventHref(session),
  });
  return { recent: recent.map(toLine("recent")), upcoming: upcoming.map(toLine("upcoming")) };
}

/** "Finished Nov 26 · 48 days · 23h · 10 tasks": a finished project at a glance. */
function finishedSummary(
  project: { createdAt: Date; completedAt: Date | null },
  totalMinutes: number,
  tasksDone: number,
  timeZone: string,
) {
  // completedAt is a real moment, so it's shown in the user's time zone.
  const finishedAt = project.completedAt ?? project.createdAt;
  const parts = [
    `Finished ${finishedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone })}`,
    `${wholeDaysBetween(project.createdAt, finishedAt)} days`,
  ];
  if (totalMinutes > 0) parts.push(formatDuration(totalMinutes));
  parts.push(`${tasksDone} ${tasksDone === 1 ? "task" : "tasks"}`);
  return parts.join(" · ");
}

/**
 * The Project Tracker on one screen, styled as a manila folder: a folder
 * tab for each of the projects due soonest (plus "More" and "+"), and the
 * open project as the page. Where a quick list is a scratchpad, a project is
 * a journey toward a finish line, so the page leads with the end goal, then
 * how far along it is (tasks done, time put in from its calendar sessions,
 * the due-date countdown) and the next task to do. Everything is edited in
 * place.
 */
export function ProjectsView() {
  const search = useSearchParams();
  const { data: board } = useQuery(projectsQuery);
  const { data: intentions } = useQuery(intentionsQuery);
  // Calendar saves change these, so they're loaded again on each opening.
  const { data: sessions = [] } = useQuery({ ...projectSessionsQuery, refetchOnMount: "always" });
  const saves = useProjectSaves();
  if (!board || !intentions) return <PanelLoading />;

  const view = search.get("view");
  const show = view === "new" || view === "all" ? view : "project";
  const activeId = search.get("id");
  const { projects, timeZone, use24HourClock } = board;
  const activeProjects = sortByDueSoonest(projects.filter((saved) => saved.status !== "COMPLETED"));
  const finishedProjects = projects.filter((saved) => saved.status === "COMPLETED");
  // With none picked in the address, the first one in progress.
  const project =
    show !== "project" ? null : activeId ? projects.find((saved) => saved.id === activeId) : activeProjects[0];

  // Event times are wall-clock, so "now" is too (see AGENTS.md).
  const now = toWallClockDate(new Date(), timeZone);
  const { start: weekStart, end: weekEnd } = getWeekRange(now);
  const clock = { now, weekStart, weekEnd };

  const open: FolderTabsOpen =
    show === "new"
      ? { kind: "new" }
      : show === "all" || project?.status === "COMPLETED"
        ? { kind: "all" }
        : project
          ? { kind: "project", id: project.id }
          : null;

  const intentionChoices: IntentionChoice[] = intentions.map((intention) => ({
    id: intention.id,
    name: intention.name,
    colorHex: findIntentionColor(intention.color)?.hex ?? null,
  }));
  const withTaskCounts = (saved: StoredProject) => ({
    ...saved,
    tasksDone: saved.tasks.filter((task) => task.done).length,
    tasksTotal: saved.tasks.length,
  });

  return (
    <div className="flex flex-col gap-5">
      <ProjectFolderTabs
        projects={pickTabs(activeProjects, project?.id).tabs.map(withTaskCounts)}
        showMore={activeProjects.length > RECENT_TAB_COUNT || finishedProjects.length > 0}
        open={open}
      />

      {show === "new" && (
        <NewProjectForm
          intentions={intentionChoices}
          // Starts it, then opens it straight away.
          onCreate={(details) => showAddress(dashboardRoutes.projects(saves.createProject(details)))}
        />
      )}

      {show === "all" && (
        <AllProjects
          active={activeProjects.map(withTaskCounts).map((saved) => ({
            id: saved.id,
            title: saved.title,
            tasksDone: saved.tasksDone,
            tasksTotal: saved.tasksTotal,
            due: saved.dueDate ? formatDueDate(saved.dueDate) : null,
          }))}
          // Newest finish first.
          finished={[...finishedProjects]
            .sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0))
            .map((saved) => ({
              id: saved.id,
              title: saved.title,
              endGoal: saved.endGoal,
              summary: finishedSummary(
                saved,
                timeFor(saved.id, sessions, clock).totalMinutes,
                saved.tasks.filter((task) => task.done).length,
                timeZone,
              ),
            }))}
        />
      )}

      {show === "project" && !activeId && !project && (
        <PopupEmptyState
          message={
            finishedProjects.length > 0
              ? "Nothing in progress. Ready for the next finish line?"
              : "No projects yet. Pick something with a real finish line, like running your first 5k."
          }
          action={{ href: dashboardRoutes.newProject(), label: "Start a project" }}
        />
      )}

      {project && (
        // A fresh set of boxes for each project, so switching tabs drops
        // anything half-typed.
        <ProjectPage
          key={project.id}
          project={project}
          intentionChoices={intentionChoices}
          time={timeFor(project.id, sessions, clock)}
          sessionList={sessionListFor(project.id, sessions, now, use24HourClock)}
          lastWorked={describeLastWorked(
            sessions.filter((session) => session.projectId === project.id),
            // Ticks are real moments; make them wall-clock like the sessions.
            project.tasks.flatMap((task) => (task.completedAt ? [toWallClockDate(task.completedAt, timeZone)] : [])),
            clock,
          )}
          today={now.toISOString().slice(0, 10)}
          timeZone={timeZone}
          saves={saves}
        />
      )}
    </div>
  );
}

function ProjectPage({
  project,
  intentionChoices,
  time,
  sessionList,
  lastWorked,
  today,
  timeZone,
  saves,
}: {
  project: StoredProject;
  intentionChoices: IntentionChoice[];
  time: { weekMinutes: number; totalMinutes: number };
  sessionList: ReturnType<typeof sessionListFor>;
  /** "Last worked on 5 days ago", or null when there's been work this week. */
  lastWorked: string | null;
  /** The user's today, e.g. "2026-11-26", for the due-date countdown. */
  today: string;
  timeZone: string;
  saves: ReturnType<typeof useProjectSaves>;
}) {
  const closePanel = useClosePanel();
  const finished = project.status === "COMPLETED";
  const tasksDone = project.tasks.filter((task) => task.done).length;
  const nextTask = project.tasks.find((task) => !task.done);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 sm:flex-nowrap">
        <EditableName
          id={project.id}
          name={project.title}
          label="Project name"
          fieldName="title"
          renameAction={async (id, formData) => saves.changeProject(id, { title: textOf(formData, "title") })}
          className={`${pageHeadingClassName} wrap-anywhere`}
        />
        <ProjectStatusControls
          projectId={project.id}
          status={project.status}
          pauseAction={async (id) => saves.setStatus(id, "PAUSED")}
          resumeAction={async (id) => saves.setStatus(id, "ACTIVE")}
          completeAction={async (id) => saves.setStatus(id, "COMPLETED")}
          deleteAction={async (id) => {
            saves.deleteProject(id);
            closePanel();
          }}
        />
      </div>

      {/* The end goal leads the page: it's what makes this a project. */}
      <div className="flex items-start gap-2.5">
        <Flag className="mt-1 size-5 shrink-0 text-amber-600" aria-label="End goal" />
        <EditableName
          id={project.id}
          name={project.endGoal}
          label="End goal"
          fieldName="endGoal"
          as="p"
          renameAction={async (id, formData) => saves.changeProject(id, { endGoal: textOf(formData, "endGoal") })}
          className="text-lg font-medium leading-snug wrap-anywhere"
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {!finished && (
          <ProjectDueDate
            dueDate={project.dueDate ? dueDateInputValue(project.dueDate) : ""}
            today={today}
            saveAction={async (dueDate) => saves.changeProject(project.id, { dueDate })}
          />
        )}
        <ProjectIntentionChips
          intentions={intentionChoices}
          selectedIds={project.intentionIds}
          saveAction={async (intentionIds) => saves.changeProject(project.id, { intentionIds })}
        />
      </div>

      {finished ? (
        <p className="flex items-center gap-2 rounded-lg border border-dashed border-amber-700/30 bg-[#fdf3dc] px-3 py-2 text-sm text-amber-950">
          <Trophy className="size-4 shrink-0 text-amber-600" aria-hidden />
          {finishedSummary(project, time.totalMinutes, tasksDone, timeZone)}
          {project.dueDate && ` · was due ${formatDueDate(project.dueDate)}`}
        </p>
      ) : (
        <ProjectSessions recent={sessionList.recent} upcoming={sessionList.upcoming}>
          <ProgressStrip
            tasksDone={tasksDone}
            taskCount={project.tasks.length}
            time={time}
            lastWorked={lastWorked}
            // With nothing else to say, the line still needs a name to open.
            fallback={sessionList.upcoming.length > 0 ? "Sessions coming up" : null}
          />
        </ProjectSessions>
      )}

      {!finished && nextTask && (
        <div className="flex items-center gap-3 rounded-lg bg-[#fdf3dc] px-3 py-1.5">
          <span className="shrink-0 text-xs font-semibold tracking-wide text-amber-800 uppercase">Next up</span>
          <span className="min-w-0 flex-1 truncate text-[15px]" title={nextTask.text}>
            {nextTask.text}
          </span>
          <div className="flex shrink-0 items-center">
            <ScheduleIconLink
              href={dashboardRoutes.newEvent({ title: nextTask.text, projectId: project.id })}
            />
            <StartNowButton itemId={nextTask.id} startNowAction={scheduleProjectTaskNowAction} />
          </div>
        </div>
      )}

      <Checklist
        listId={project.id}
        items={project.tasks}
        changesShowInItems
        addPlaceholder="New task"
        toggleAction={async (taskId) =>
          saves.changeTask(taskId, { done: !project.tasks.some((task) => task.id === taskId && task.done) })
        }
        addAction={async (projectId, formData) => saves.addTask(projectId, textOf(formData))}
        editTextAction={async (taskId, formData) => saves.changeTask(taskId, { text: textOf(formData) })}
        deleteAction={async (taskId) => saves.deleteTask(taskId)}
        scheduleProjectId={project.id}
        startNowAction={scheduleProjectTaskNowAction}
        // A project just started is ready for its first task.
        focusNewItem={project.tasks.length === 0}
      />
    </div>
  );
}

/**
 * "▓▓▓▓░░ 6 of 10 tasks · 4h this week · 23h total", one quiet line. A week
 * with no time put in leaves "this week" out, and a project gone quiet says
 * when it was last worked on.
 */
function ProgressStrip({
  tasksDone,
  taskCount,
  time,
  lastWorked,
  fallback,
}: {
  tasksDone: number;
  taskCount: number;
  time: { weekMinutes: number; totalMinutes: number };
  lastWorked: string | null;
  /** Shown when there's no progress to report yet. */
  fallback: string | null;
}) {
  const parts = [];
  if (taskCount > 0) parts.push(`${tasksDone} of ${taskCount} tasks`);
  // Only real time this week; "0m this week" read oddly next to a task
  // ticked off this week.
  if (time.weekMinutes > 0) parts.push(`${formatDuration(time.weekMinutes)} this week`);
  if (time.totalMinutes > 0) parts.push(`${formatDuration(time.totalMinutes)} total`);
  if (lastWorked) parts.push(lastWorked);
  if (parts.length === 0 && fallback) parts.push(fallback);
  if (parts.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
      {taskCount > 0 && (
        <div
          role="progressbar"
          aria-label="Tasks done"
          aria-valuemin={0}
          aria-valuemax={taskCount}
          aria-valuenow={tasksDone}
          className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-amber-900/10"
        >
          <div
            className="h-full rounded-full bg-amber-500 transition-[width]"
            style={{ width: `${(tasksDone / taskCount) * 100}%` }}
          />
        </div>
      )}
      <span>{parts.join(" · ")}</span>
    </div>
  );
}
