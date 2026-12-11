import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { api } from "./api-client";
import type { ProjectsBoard, StoredProject } from "./projects-board";
import type { storedProjectSessions } from "./stored-reads";
import { StoreArea } from "./store-area";

export type ProjectStatus = StoredProject["status"];
export type ProjectSession = Awaited<ReturnType<typeof storedProjectSessions>>[number];
type ProjectDetails = Pick<StoredProject, "title" | "endGoal" | "intentionIds" | "dueDate">;
type StoredTask = StoredProject["tasks"][number];

/** The Project Tracker popup's data, kept in the browser's store. */
export const projectsQuery = queryOptions({
  queryKey: ["projects"],
  queryFn: () => api.get<ProjectsBoard>("/api/projects"),
});

/**
 * The calendar sessions behind each project's time put in. Event saves
 * change these, so the popup loads them again each time it opens.
 */
export const projectSessionsQuery = queryOptions({
  queryKey: ["projects", "sessions"],
  queryFn: () => api.get<ProjectSession[]>("/api/project-sessions"),
});

/** The projects in the browser's store; each save shows its change here at once. */
export class ProjectsStore extends StoreArea {
  constructor(queryClient: QueryClient) {
    super(queryClient, "projects");
  }

  findProject(id: string) {
    return this.board()?.projects.find((project) => project.id === id);
  }

  findTask(taskId: string) {
    return this.board()
      ?.projects.flatMap((project) => project.tasks)
      .find((task) => task.id === taskId);
  }

  addProject(project: ProjectDetails & { id: string }) {
    const started = { ...project, status: "ACTIVE" as const, createdAt: new Date(), completedAt: null, tasks: [] };
    this.changeProjects((projects) => [...projects, started]);
  }

  changeProject(id: string, change: Partial<ProjectDetails>) {
    this.changeProjects((projects) => projects.map((project) => (project.id === id ? { ...project, ...change } : project)));
  }

  setStatus(id: string, status: ProjectStatus) {
    this.changeProjects((projects) =>
      projects.map((project) =>
        project.id === id
          ? { ...project, status, completedAt: status === "COMPLETED" ? new Date() : project.completedAt }
          : project,
      ),
    );
  }

  removeProject(id: string) {
    this.changeProjects((projects) => projects.filter((project) => project.id !== id));
  }

  addTask(projectId: string, task: { id: string; text: string }) {
    this.changeProjects((projects) =>
      projects.map((project) =>
        project.id === projectId
          ? { ...project, tasks: [...project.tasks, { ...task, done: false, completedAt: null }] }
          : project,
      ),
    );
  }

  changeTask(taskId: string, change: { text: string } | { done: boolean }) {
    const changed = (task: StoredTask) =>
      "done" in change ? { ...task, done: change.done, completedAt: change.done ? new Date() : null } : { ...task, ...change };
    this.changeTasks((tasks) => tasks.map((task) => (task.id === taskId ? changed(task) : task)));
  }

  removeTask(taskId: string) {
    this.changeTasks((tasks) => tasks.filter((task) => task.id !== taskId));
  }

  private board() {
    return this.queryClient.getQueryData(projectsQuery.queryKey);
  }

  private changeProjects(update: (projects: StoredProject[]) => StoredProject[]) {
    this.queryClient.setQueryData(projectsQuery.queryKey, (board) => board && { ...board, projects: update(board.projects) });
  }

  private changeTasks(update: (tasks: StoredTask[]) => StoredTask[]) {
    this.changeProjects((projects) => projects.map((project) => ({ ...project, tasks: update(project.tasks) })));
  }
}
