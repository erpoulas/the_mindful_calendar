// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "@/app/auth/confirm/route";

const { verifyOtp, exchangeCodeForSession } = vi.hoisted(() => ({
  verifyOtp: vi.fn(async (): Promise<{ error: unknown }> => ({ error: null })),
  exchangeCodeForSession: vi.fn(async (): Promise<{ error: unknown }> => ({ error: null })),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { verifyOtp, exchangeCodeForSession } }),
}));

function open(query: string) {
  return GET(new Request(`http://localhost/auth/confirm?${query}`) as unknown as NextRequest);
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("GET /auth/confirm", () => {
  it("signs in with an emailed token and goes on to set a new password", async () => {
    const response = await open("token_hash=abc&type=recovery&next=/reset-password");

    expect(verifyOtp).toHaveBeenCalledWith({ type: "recovery", token_hash: "abc" });
    expect(response.headers.get("location")).toBe("http://localhost/reset-password");
  });

  it("also takes the code that Supabase's default email link brings", async () => {
    const response = await open("code=xyz&next=/reset-password");

    expect(exchangeCodeForSession).toHaveBeenCalledWith("xyz");
    expect(response.headers.get("location")).toBe("http://localhost/reset-password");
  });

  it("sends a link that doesn't work back to ask for a new one, saying why", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({ error: new Error("expired") });

    const response = await open("code=old&next=/reset-password");

    expect(response.headers.get("location")).toBe("http://localhost/forgot-password?error=invalid-link");
  });

  it("does the same for a link with nothing to sign in with", async () => {
    const response = await open("next=/reset-password");

    expect(verifyOtp).not.toHaveBeenCalled();
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe("http://localhost/forgot-password?error=invalid-link");
  });
});
