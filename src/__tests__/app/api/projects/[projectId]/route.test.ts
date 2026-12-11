// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/projects/[projectId]/route";
import { completeProject, deleteProject, pauseProject, resumeProject, updateProject } from "@/lib/projects";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/projects", () => ({
  updateProject: vi.fn(async () => ({ id: "p1" })),
  pauseProject: vi.fn(async () => ({ id: "p1" })),
  resumeProject: vi.fn(async () => ({ id: "p1" })),
  completeProject: vi.fn(async () => ({ id: "p1" })),
  deleteProject: vi.fn(async () => ({ id: "p1" })),
}));

const forProject = { params: Promise.resolve({ projectId: "p1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/projects/p1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;
const patch = (body: unknown) => PATCH(request("PATCH", body), forProject);
const mine = { userId: "user-1", projectId: "p1" };

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/projects/[projectId]", () => {
  it("saves one field at a time and forgets the stored projects", async () => {
    await patch({ title: "5k" });
    await patch({ endGoal: "Run it" });
    await patch({ intentionIds: ["i1", "i2"] });

    expect(updateProject).toHaveBeenNthCalledWith(1, {}, { ...mine, title: "5k" });
    expect(updateProject).toHaveBeenNthCalledWith(2, {}, { ...mine, endGoal: "Run it" });
    expect(updateProject).toHaveBeenNthCalledWith(3, {}, { ...mine, intentionIds: ["i1", "i2"] });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["projects"]);
  });

  it("sets the due date from a date box's value, and clears it when empty", async () => {
    await patch({ dueDate: "2026-10-12" });
    await patch({ dueDate: "" });

    expect(updateProject).toHaveBeenNthCalledWith(1, {}, { ...mine, dueDate: new Date("2026-10-12T00:00:00Z") });
    expect(updateProject).toHaveBeenNthCalledWith(2, {}, { ...mine, dueDate: null });
  });

  it("pauses, resumes and finishes a project", async () => {
    await patch({ status: "PAUSED" });
    await patch({ status: "ACTIVE" });
    await patch({ status: "COMPLETED" });

    expect(pauseProject).toHaveBeenCalledWith({}, mine);
    expect(resumeProject).toHaveBeenCalledWith({}, mine);
    expect(completeProject).toHaveBeenCalledWith({}, mine);
  });

  it("turns down a blank name or no intentions, and answers 404 for another user's project", async () => {
    expect((await patch({ title: " " })).status).toBe(400);
    expect((await patch({ intentionIds: [] })).status).toBe(400);
    vi.mocked(updateProject).mockResolvedValueOnce(null);
    expect((await patch({ title: "Mine" })).status).toBe(404);
  });
});

describe("DELETE /api/projects/[projectId]", () => {
  it("deletes the project and forgets the projects and the events it was on", async () => {
    const response = await DELETE(request("DELETE"), forProject);

    expect(response.status).toBe(200);
    expect(deleteProject).toHaveBeenCalledWith({}, mine);
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["projects", "events"]);
  });
});
