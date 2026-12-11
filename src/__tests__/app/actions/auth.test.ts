// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { requestPasswordResetAction } from "@/app/actions/auth";

const { resetPasswordForEmail } = vi.hoisted(() => ({
  resetPasswordForEmail: vi.fn(async () => ({ error: null })),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { resetPasswordForEmail } }),
}));
vi.mock("@/lib/auth", () => ({ isDemoUser: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: "https://www.mindfulplanner.app" }),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe("requestPasswordResetAction", () => {
  it("emails a link back to this site's confirm page, whatever site asked", async () => {
    const formData = new FormData();
    formData.set("email", "me@example.com");

    const state = await requestPasswordResetAction(undefined, formData);

    expect(resetPasswordForEmail).toHaveBeenCalledWith("me@example.com", {
      redirectTo: "https://www.mindfulplanner.app/auth/confirm?next=/reset-password",
    });
    expect(state?.success).toBe(true);
  });
});
