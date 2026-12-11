import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import type { ProjectsBoard, StoredProject } from "@/lib/projects-board";
import { projectSessionsQuery, projectsQuery, ProjectsStore } from "@/lib/projects-store";
import { makeQueryClient } from "@/lib/query-client";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => ({})) } }));

const PROJECT: StoredProject = {
  id: "p1",
  title: "5k",
  endGoal: "Run it",
  status: "ACTIVE",
  dueDate: null,
  createdAt: new Date("2026-11-01T00:00:00Z"),
  completedAt: null,
  intentionIds: ["i1"],
  tasks: [
    { id: "t1", text: "Buy shoes", done: false, completedAt: null },
    { id: "t2", text: "Run 1k", done: true, completedAt: new Date("2026-11-02T00:00:00Z") },
  ],
};
const BOARD: ProjectsBoard = { projects: [PROJECT], timeZone: "UTC", use24HourClock: false };

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(projectsQuery.queryKey, BOARD);
  return {
    store: new ProjectsStore(queryClient),
    project: (id = "p1") => queryClient.getQueryData(projectsQuery.queryKey)!.projects.find((saved) => saved.id === id),
  };
}

describe("projectsQuery and projectSessionsQuery", () => {
  it("load from their endpoints, both in the projects area", async () => {
    await makeQueryClient().fetchQuery(projectsQuery);
    await makeQueryClient().fetchQuery(projectSessionsQuery);

    expect(projectsQuery.queryKey).toEqual(["projects"]);
    expect(projectSessionsQuery.queryKey).toEqual(["projects", "sessions"]);
    expect(api.get).toHaveBeenCalledWith("/api/projects");
    expect(api.get).toHaveBeenCalledWith("/api/project-sessions");
  });
});

describe("ProjectsStore", () => {
  it("adds a project in progress with no tasks yet, and finds it", () => {
    const { store, project } = setUp();

    store.addProject({ id: "p2", title: "Garden", endGoal: "Grow tomatoes", intentionIds: ["i1"], dueDate: null });

    expect(project("p2")).toMatchObject({ title: "Garden", status: "ACTIVE", tasks: [], completedAt: null });
    expect(store.findProject("p2")?.title).toBe("Garden");
  });

  it("changes a project's fields, leaving the rest", () => {
    const { store, project } = setUp();

    store.changeProject("p1", { title: "Half marathon" });
    store.changeProject("p1", { dueDate: new Date("2026-12-24T00:00:00Z"), intentionIds: ["i1", "i2"] });

    expect(project()).toMatchObject({
      title: "Half marathon",
      endGoal: "Run it",
      dueDate: new Date("2026-12-24T00:00:00Z"),
      intentionIds: ["i1", "i2"],
    });
  });

  it("stamps when a project was finished", () => {
    const { store, project } = setUp();

    store.setStatus("p1", "COMPLETED");

    expect(project()?.status).toBe("COMPLETED");
    expect(project()?.completedAt).toBeInstanceOf(Date);
  });

  it("removes a project", () => {
    const { store, project } = setUp();

    store.removeProject("p1");

    expect(project()).toBeUndefined();
  });

  it("adds, changes and removes tasks, finding a task's project", () => {
    const { store, project } = setUp();

    store.addTask("p1", { id: "t3", text: "Run 5k" });
    store.changeTask("t1", { done: true });
    store.changeTask("t2", { done: false });
    store.changeTask("t3", { text: "Run the 5k" });
    store.removeTask("t2");

    expect(project()?.tasks.map(({ text, done }) => ({ text, done }))).toEqual([
      { text: "Buy shoes", done: true },
      { text: "Run the 5k", done: false },
    ]);
    expect(project()?.tasks[0].completedAt).toBeInstanceOf(Date);
    expect(store.findTask("t3")?.text).toBe("Run the 5k");
  });
});
