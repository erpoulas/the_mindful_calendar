// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { PUT } from "@/app/api/settings/display/route";
import { forgetStoredFromRoute } from "@/lib/stored-results";
import { setCalendarDisplaySettings } from "@/lib/user-settings";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/user-settings", () => ({ setCalendarDisplaySettings: vi.fn(async () => ({})) }));

const put = (body: unknown) =>
  PUT(new Request("http://localhost/api/settings/display", { method: "PUT", body: JSON.stringify(body) }) as unknown as NextRequest, {
    params: Promise.resolve({}),
  });

describe("PUT /api/settings/display", () => {
  it("saves the extra time zones and clock, and forgets only the settings", async () => {
    expect((await put({ extraTimezones: ["Asia/Tokyo", "Asia/Tokyo"], clockFormat: "24" })).status).toBe(200);

    expect(setCalendarDisplaySettings).toHaveBeenCalledWith({}, { userId: "user-1", extraTimezones: ["Asia/Tokyo"], use24HourClock: true });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["settings"]);
  });

  it("turns down too many zones or an unknown clock", async () => {
    expect((await put({ extraTimezones: ["Asia/Tokyo", "Europe/Paris", "Africa/Lagos", "America/Lima"], clockFormat: "12" })).status).toBe(400);
    expect((await put({ extraTimezones: [], clockFormat: "36" })).status).toBe(400);
  });
});
