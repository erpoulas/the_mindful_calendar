// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { PUT } from "@/app/api/post-its/order/route";
import { reorderPostIts } from "@/lib/post-its";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/post-its", () => ({ reorderPostIts: vi.fn(async () => undefined) }));

const put = (body: unknown) =>
  PUT(new Request("http://localhost/api/post-its/order", { method: "PUT", body: JSON.stringify(body) }) as unknown as NextRequest, {
    params: Promise.resolve({}),
  });

describe("PUT /api/post-its/order", () => {
  it("saves the new order, and forgets only the post-its", async () => {
    expect((await put({ orderedIds: ["p2", "p1"] })).status).toBe(200);

    expect(reorderPostIts).toHaveBeenCalledWith({}, { userId: "user-1", orderedIds: ["p2", "p1"] });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["postIts"]);
  });

  it("turns down anything but a list of ids", async () => {
    expect((await put({ orderedIds: "p1" })).status).toBe(400);
  });
});
