// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "@/app/api/account/route";
import { readAccountDetails } from "@/lib/account-details";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/account-details", () => ({
  readAccountDetails: vi.fn(async () => ({ email: "me@example.com", demo: false, googleConnected: true, googleConfigured: true })),
}));

describe("GET /api/account", () => {
  it("answers with what the Account popup shows besides the settings", async () => {
    const response = await GET(new Request("http://localhost/api/account") as unknown as NextRequest, { params: Promise.resolve({}) });

    expect(await response.json()).toEqual({ email: "me@example.com", demo: false, googleConnected: true, googleConfigured: true });
    expect(readAccountDetails).toHaveBeenCalledWith("user-1");
  });
});
