// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "@/app/api/intentions/route";
import { storedIntentions } from "@/lib/stored-reads";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/stored-reads", () => ({ storedIntentions: vi.fn(async () => [{ id: "i1", name: "Health" }]) }));

describe("GET /api/intentions", () => {
  it("answers with the user's intentions", async () => {
    const response = await GET(new Request("http://localhost/api/intentions") as unknown as NextRequest, { params: Promise.resolve({}) });

    expect(await response.json()).toEqual([{ id: "i1", name: "Health" }]);
    expect(storedIntentions).toHaveBeenCalledWith("user-1");
  });
});
