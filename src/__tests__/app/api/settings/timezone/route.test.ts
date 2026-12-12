// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { PUT } from "@/app/api/settings/timezone/route";
import { forgetStoredFromRoute } from "@/lib/stored-results";
import { setUserTimezone } from "@/lib/user-settings";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/user-settings", () => ({ setUserTimezone: vi.fn(async () => ({})) }));

const put = (body: unknown) =>
  PUT(new Request("http://localhost/api/settings/timezone", { method: "PUT", body: JSON.stringify(body) }) as unknown as NextRequest, {
    params: Promise.resolve({}),
  });

describe("PUT /api/settings/timezone", () => {
  it("saves the time zone, and forgets the settings and the events drawn in it", async () => {
    expect((await put({ timezone: "America/Denver" })).status).toBe(200);

    expect(setUserTimezone).toHaveBeenCalledWith({}, { userId: "user-1", timezone: "America/Denver" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["settings", "events"]);
  });

  it("turns down a time zone that doesn't exist", async () => {
    expect((await put({ timezone: "Mars/Olympus" })).status).toBe(400);
  });
});
