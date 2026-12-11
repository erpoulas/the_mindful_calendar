// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "@/app/api/project-sessions/route";
import { storedProjectSessions } from "@/lib/stored-reads";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/stored-reads", () => ({ storedProjectSessions: vi.fn(async () => [{ id: "e1" }]) }));

describe("GET /api/project-sessions", () => {
  it("answers with the timed events linked to projects", async () => {
    const response = await GET(new Request("http://localhost/api/project-sessions") as unknown as NextRequest, {
      params: Promise.resolve({}),
    });

    expect(await response.json()).toEqual([{ id: "e1" }]);
    expect(storedProjectSessions).toHaveBeenCalledWith("user-1");
  });
});
