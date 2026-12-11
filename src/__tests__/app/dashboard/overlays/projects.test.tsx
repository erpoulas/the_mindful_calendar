import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ProjectsView } from "@/app/dashboard/overlays/projects";
import { intentionsQuery, type StoredIntention } from "@/lib/intentions-store";
import type { ProjectsBoard, StoredProject } from "@/lib/projects-board";
import { projectSessionsQuery, projectsQuery } from "@/lib/projects-store";
import { makeQueryClient } from "@/lib/query-client";

const { address, saves, close } = vi.hoisted(() => ({
  address: { search: new URLSearchParams() },
  saves: {
    createProject: vi.fn(() => "new-project"),
    changeProject: vi.fn(),
    setStatus: vi.fn(),
    deleteProject: vi.fn(),
    addTask: vi.fn(),
    changeTask: vi.fn(),
    deleteTask: vi.fn(),
  },
  close: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => address.search }));
vi.mock("@/app/dashboard/overlays/use-project-saves", () => ({ useProjectSaves: () => saves }));
vi.mock("@/app/dashboard/panel-sheet", () => ({ useClosePanel: () => close }));
vi.mock("@/app/actions/schedule-now", () => ({ scheduleProjectTaskNowAction: vi.fn() }));
vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(() => new Promise(() => {})) } }));

const project = (id: string, title: string, more: Partial<StoredProject> = {}): StoredProject => ({
  id,
  title,
  endGoal: `Finish ${title}`,
  status: "ACTIVE",
  dueDate: null,
  createdAt: new Date("2026-11-01T00:00:00Z"),
  completedAt: null,
  intentionIds: ["i1"],
  tasks: [],
  ...more,
});
const BOARD: ProjectsBoard = {
  projects: [
    project("p1", "Garden", {
      tasks: [
        { id: "t1", text: "Buy seeds", done: true, completedAt: new Date("2026-11-02T00:00:00Z") },
        { id: "t2", text: "Plant", done: false, completedAt: null },
      ],
    }),
    project("p2", "5k", { dueDate: new Date("2026-11-20T00:00:00Z") }),
    project("p3", "Quilt", { status: "COMPLETED", completedAt: new Date("2026-11-05T00:00:00Z") }),
  ],
  timeZone: "UTC",
  use24HourClock: false,
};
const INTENTIONS = [{ id: "i1", name: "Health", color: null }] as StoredIntention[];

function renderPopup(search = "") {
  address.search = new URLSearchParams(search);
  const queryClient = makeQueryClient();
  queryClient.setQueryData(projectsQuery.queryKey, BOARD);
  queryClient.setQueryData(projectSessionsQuery.queryKey, []);
  queryClient.setQueryData(intentionsQuery.queryKey, INTENTIONS);
  return render(
    <QueryClientProvider client={queryClient}>
      <ProjectsView />
    </QueryClientProvider>,
  );
}


afterEach(() => {
  vi.clearAllMocks();
});

describe("ProjectsView", () => {
  it("opens the project due soonest, with tabs for those in progress, straight from the store", () => {
    renderPopup();

    expect(screen.getByRole("link", { name: "5k" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /Garden/ })).toHaveAttribute("href", "/dashboard/projects?id=p1");
    expect(screen.getByText("Finish 5k")).toBeInTheDocument();
  });

  it("opens the project in the address, with its progress and next task", () => {
    renderPopup("id=p1");

    expect(screen.getByText("Finish Garden")).toBeInTheDocument();
    expect(screen.getByText(/1 of 2 tasks/)).toBeInTheDocument();
    expect(screen.getByText("Next up").nextSibling).toHaveTextContent("Plant");
  });

  it("ticks a task off, and pauses the project, through the saves", () => {
    renderPopup("id=p1");

    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));

    expect(saves.changeTask).toHaveBeenCalledWith("t2", { done: true });
    expect(saves.setStatus).toHaveBeenCalledWith("p1", "PAUSED");
  });

  it("lists finished projects on the More page", () => {
    renderPopup("view=all");

    expect(screen.getByRole("link", { name: /Quilt/ })).toHaveAttribute("href", "/dashboard/projects?id=p3");
  });

  it("starts a new project and opens it at once", () => {
    const pushState = vi.spyOn(window.history, "pushState");
    renderPopup("view=new");

    fireEvent.change(screen.getByRole("textbox", { name: "Project name" }), { target: { value: "Quilt 2" } });
    fireEvent.change(screen.getByRole("textbox", { name: "End goal" }), { target: { value: "A bigger quilt" } });
    fireEvent.click(screen.getByRole("button", { name: "Health" }));
    fireEvent.click(screen.getByRole("button", { name: "Start project" }));

    expect(saves.createProject).toHaveBeenCalledWith({ title: "Quilt 2", endGoal: "A bigger quilt", intentionIds: ["i1"], dueDate: "" });
    expect(pushState).toHaveBeenCalledWith(null, "", "/dashboard/projects?id=new-project");
  });
});
