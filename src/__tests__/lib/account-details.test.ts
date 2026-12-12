// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { readAccountDetails } from "@/lib/account-details";
import { currentEmail, isDemoUser } from "@/lib/auth";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar";
import { getGoogleConnection } from "@/lib/google-connections";

vi.mock("@/lib/auth", () => ({ currentEmail: vi.fn(async () => "me@example.com"), isDemoUser: vi.fn(async () => false) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/google-calendar", () => ({ isGoogleCalendarConfigured: vi.fn(() => true) }));
vi.mock("@/lib/google-connections", () => ({ getGoogleConnection: vi.fn(async () => null) }));

afterEach(() => {
  vi.clearAllMocks();
});

describe("readAccountDetails", () => {
  it("gathers the email, demo flag and Google connection", async () => {
    expect(await readAccountDetails("user-1")).toEqual({ email: "me@example.com", demo: false, googleConnected: false, googleConfigured: true });
    expect(getGoogleConnection).toHaveBeenCalledWith({}, "user-1");
  });

  it("uses what the caller already read instead of reading it again", async () => {
    vi.mocked(isGoogleCalendarConfigured).mockReturnValueOnce(false);

    expect(await readAccountDetails("user-1", { demo: true, googleConnected: true })).toEqual({
      email: "me@example.com",
      demo: true,
      googleConnected: true,
      googleConfigured: false,
    });
    expect(getGoogleConnection).not.toHaveBeenCalled();
    expect(isDemoUser).not.toHaveBeenCalled();
    expect(currentEmail).toHaveBeenCalled();
  });
});
