// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "@/app/api/settings/route";
import { storedSettings } from "@/lib/stored-reads";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/stored-reads", () => ({
  storedSettings: vi.fn(async () => ({ timezone: "Europe/London", extraTimezones: [], use24HourClock: true })),
}));

describe("GET /api/settings", () => {
  it("answers with the user's settings", async () => {
    const response = await GET(new Request("http://localhost/api/settings") as unknown as NextRequest, { params: Promise.resolve({}) });

    expect(await response.json()).toEqual({ timezone: "Europe/London", extraTimezones: [], use24HourClock: true });
    expect(storedSettings).toHaveBeenCalledWith("user-1");
  });
});
