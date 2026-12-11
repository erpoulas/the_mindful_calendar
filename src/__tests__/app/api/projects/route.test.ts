// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/projects/route";
import { readProjectsBoard } from "@/lib/projects-board";
import { createProject } from "@/lib/projects";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/projects-board", () => ({
  readProjectsBoard: vi.fn(async () => ({ projects: [], timeZone: "UTC", use24HourClock: false })),
}));
vi.mock("@/lib/projects", () => ({ createProject: vi.fn(async () => ({ id: "p1" })) }));

const NEW_ID = "1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d";
const noParams = { params: Promise.resolve({}) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/projects", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/projects", () => {
  it("answers with the projects board", async () => {
    const response = await GET(request("GET"), noParams);

    expect(await response.json()).toEqual({ projects: [], timeZone: "UTC", use24HourClock: false });
    expect(readProjectsBoard).toHaveBeenCalledWith("user-1");
  });
});

describe("POST /api/projects", () => {
  it("makes a project with the browser's id, turning the date box's value into a due date", async () => {
    const response = await POST(
      request("POST", { id: NEW_ID, title: " 5k ", endGoal: "Run it", intentionIds: ["i1"], dueDate: "2026-10-12" }),
      noParams,
    );

    expect(response.status).toBe(200);
    expect(createProject).toHaveBeenCalledWith(
      {},
      { userId: "user-1", id: NEW_ID, title: "5k", endGoal: "Run it", intentionIds: ["i1"], dueDate: new Date("2026-10-12T00:00:00Z") },
    );
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["projects"]);
  });

  it("leaves the due date out when there's none", async () => {
    await POST(request("POST", { title: "5k", endGoal: "Run it", intentionIds: ["i1"], dueDate: "" }), noParams);

    expect(vi.mocked(createProject).mock.calls[0][1].dueDate).toBeUndefined();
  });

  it("turns down a project with no intentions", async () => {
    const response = await POST(request("POST", { title: "5k", endGoal: "Run it", intentionIds: [] }), noParams);

    expect(response.status).toBe(400);
    expect(createProject).not.toHaveBeenCalled();
  });
});
