// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { POST } from "@/app/api/projects/[projectId]/tasks/route";
import { addProjectTask } from "@/lib/projects";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/projects", () => ({ addProjectTask: vi.fn(async () => ({ id: "t1" })) }));

const NEW_ID = "1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d";
const forProject = { params: Promise.resolve({ projectId: "p1" }) };
const request = (body: unknown) =>
  new Request("http://localhost/api/projects/p1/tasks", { method: "POST", body: JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("POST /api/projects/[projectId]/tasks", () => {
  it("adds a task with the browser's id", async () => {
    const response = await POST(request({ id: NEW_ID, text: " Buy shoes " }), forProject);

    expect(response.status).toBe(200);
    expect(addProjectTask).toHaveBeenCalledWith({}, { userId: "user-1", projectId: "p1", id: NEW_ID, text: "Buy shoes" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["projects"]);
  });

  it("answers 404 for another user's project", async () => {
    vi.mocked(addProjectTask).mockResolvedValueOnce(null);

    expect((await POST(request({ text: "Sneaky" }), forProject)).status).toBe(404);
  });
});
