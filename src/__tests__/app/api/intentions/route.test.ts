// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/intentions/route";
import { createIntention } from "@/lib/intentions";
import { storedIntentions } from "@/lib/stored-reads";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/stored-reads", () => ({ storedIntentions: vi.fn(async () => [{ id: "i1", name: "Health" }]) }));
vi.mock("@/lib/intentions", () => ({ createIntention: vi.fn(async () => ({ id: "i2" })) }));

const NEW_ID = "1a2b3c4d-5e6f-4a8b-9c0d-1e2f3a4b5c6d";
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/intentions", { method: "POST", body: JSON.stringify(body) }) as unknown as NextRequest, {
    params: Promise.resolve({}),
  });

describe("GET /api/intentions", () => {
  it("answers with the user's intentions", async () => {
    const response = await GET(new Request("http://localhost/api/intentions") as unknown as NextRequest, { params: Promise.resolve({}) });

    expect(await response.json()).toEqual([{ id: "i1", name: "Health" }]);
    expect(storedIntentions).toHaveBeenCalledWith("user-1");
  });
});

describe("POST /api/intentions", () => {
  it("adds one with the browser's id and forgets the stored intentions", async () => {
    expect((await post({ id: NEW_ID, name: " Health ", color: "sage" })).status).toBe(200);

    expect(createIntention).toHaveBeenCalledWith({}, { userId: "user-1", id: NEW_ID, name: "Health", color: "sage" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["intentions"]);
  });

  it("turns down a blank name or a color Google doesn't have", async () => {
    expect((await post({ name: " " })).status).toBe(400);
    expect((await post({ name: "Health", color: "neon" })).status).toBe(400);
  });
});
