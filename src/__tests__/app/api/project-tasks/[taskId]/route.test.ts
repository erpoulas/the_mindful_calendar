// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/project-tasks/[taskId]/route";
import { deleteProjectTask, setProjectTaskDone, updateProjectTaskText } from "@/lib/projects";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/projects", () => ({
  updateProjectTaskText: vi.fn(async () => ({ id: "t1" })),
  setProjectTaskDone: vi.fn(async () => ({ id: "t1" })),
  deleteProjectTask: vi.fn(async () => ({ id: "t1" })),
}));

const forTask = { params: Promise.resolve({ taskId: "t1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/project-tasks/t1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/project-tasks/[taskId]", () => {
  it("saves new text, or ticks it off", async () => {
    await PATCH(request("PATCH", { text: "Buy shoes" }), forTask);
    await PATCH(request("PATCH", { done: true }), forTask);

    expect(updateProjectTaskText).toHaveBeenCalledWith({}, { userId: "user-1", taskId: "t1", text: "Buy shoes" });
    expect(setProjectTaskDone).toHaveBeenCalledWith({}, { userId: "user-1", taskId: "t1", done: true });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["projects"]);
  });

  it("answers 404 for another user's task", async () => {
    vi.mocked(setProjectTaskDone).mockResolvedValueOnce(null);

    expect((await PATCH(request("PATCH", { done: false }), forTask)).status).toBe(404);
  });
});

describe("DELETE /api/project-tasks/[taskId]", () => {
  it("deletes the task", async () => {
    expect((await DELETE(request("DELETE"), forTask)).status).toBe(200);
    expect(deleteProjectTask).toHaveBeenCalledWith({}, { userId: "user-1", taskId: "t1" });
  });
});
