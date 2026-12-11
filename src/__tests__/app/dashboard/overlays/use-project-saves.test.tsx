import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useProjectSaves } from "@/app/dashboard/overlays/use-project-saves";
import { api, ApiRequestError } from "@/lib/api-client";
import type { ProjectsBoard } from "@/lib/projects-board";
import { projectsQuery } from "@/lib/projects-store";
import { makeQueryClient } from "@/lib/query-client";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

const BOARD: ProjectsBoard = {
  projects: [
    {
      id: "p1",
      title: "5k",
      endGoal: "Run it",
      status: "ACTIVE",
      dueDate: null,
      createdAt: new Date("2026-11-01T00:00:00Z"),
      completedAt: null,
      intentionIds: ["i1"],
      tasks: [{ id: "t1", text: "Buy shoes", done: false, completedAt: null }],
    },
  ],
  timeZone: "UTC",
  use24HourClock: false,
};
const never = () => new Promise<never>(() => {});

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(projectsQuery.queryKey, BOARD);
  const { result } = renderHook(useProjectSaves, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  });
  return { result, projects: () => queryClient.getQueryData(projectsQuery.queryKey)!.projects };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("useProjectSaves", () => {
  it("starts a project at once, saving it with the id it hands back", async () => {
    vi.mocked(api.post).mockImplementation(never);
    const { result, projects } = setUp();

    let id = "";
    act(() => {
      id = result.current.createProject({ title: "Garden", endGoal: "Grow tomatoes", intentionIds: ["i1"], dueDate: "2026-12-24" });
    });

    await waitFor(() => expect(projects()).toHaveLength(2));
    expect(projects()[1]).toMatchObject({ id, title: "Garden", dueDate: new Date("2026-12-24T00:00:00Z") });
    expect(api.post).toHaveBeenCalledWith("/api/projects", {
      id,
      title: "Garden",
      endGoal: "Grow tomatoes",
      intentionIds: ["i1"],
      dueDate: "2026-12-24",
    });
  });

  it("saves a field, the due date as the date box's value", async () => {
    vi.mocked(api.patch).mockImplementation(never);
    const { result, projects } = setUp();

    act(() => result.current.changeProject("p1", { dueDate: "2026-12-24" }));

    await waitFor(() => expect(projects()[0].dueDate).toEqual(new Date("2026-12-24T00:00:00Z")));
    expect(api.patch).toHaveBeenCalledWith("/api/projects/p1", { dueDate: "2026-12-24" });
  });

  it("puts the status back and says so when the save fails", async () => {
    vi.mocked(api.patch).mockRejectedValue(new ApiRequestError(404, "That project wasn't found"));
    const { result, projects } = setUp();

    act(() => result.current.setStatus("p1", "PAUSED"));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Couldn't update “5k”. It's back as it was."));
    expect(projects()[0].status).toBe("ACTIVE");
  });

  it("deletes a project at once and redraws the calendar once it's saved", async () => {
    vi.mocked(api.delete).mockResolvedValue({});
    const { result, projects } = setUp();

    act(() => result.current.deleteProject("p1"));

    await waitFor(() => expect(projects()).toEqual([]));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("adds, ticks and deletes tasks at once", async () => {
    vi.mocked(api.post).mockImplementation(never);
    vi.mocked(api.patch).mockImplementation(never);
    vi.mocked(api.delete).mockImplementation(never);
    const { result, projects } = setUp();

    act(() => result.current.addTask("p1", "Run 1k"));
    act(() => result.current.changeTask("t1", { done: true }));
    await waitFor(() => expect(projects()[0].tasks).toHaveLength(2));
    act(() => result.current.deleteTask("t1"));

    await waitFor(() => expect(projects()[0].tasks.map((task) => task.text)).toEqual(["Run 1k"]));
    const newTaskId = projects()[0].tasks[0].id;
    expect(api.post).toHaveBeenCalledWith("/api/projects/p1/tasks", { id: newTaskId, text: "Run 1k" });
  });
});
