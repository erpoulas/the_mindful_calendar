// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { DELETE, PATCH } from "@/app/api/dopamine-menu/[itemId]/route";
import {
  deleteDopamineMenuItem,
  setDopamineMenuItemCourse,
  setDopamineMenuItemIntention,
  updateDopamineMenuItemText,
} from "@/lib/dopamine-menu";
import { forgetStoredFromRoute } from "@/lib/stored-results";

vi.mock("@/lib/auth", () => ({ findCurrentUserId: vi.fn(async () => "user-1") }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-results", () => ({ forgetStoredFromRoute: vi.fn() }));
vi.mock("@/lib/dopamine-menu", () => ({
  updateDopamineMenuItemText: vi.fn(async () => ({ id: "d1" })),
  setDopamineMenuItemIntention: vi.fn(async () => ({ id: "d1" })),
  setDopamineMenuItemCourse: vi.fn(async () => ({ id: "d1" })),
  deleteDopamineMenuItem: vi.fn(async () => ({ id: "d1" })),
}));

const forItem = { params: Promise.resolve({ itemId: "d1" }) };
const request = (method: string, body?: unknown) =>
  new Request("http://localhost/api/dopamine-menu/d1", { method, body: body === undefined ? undefined : JSON.stringify(body) }) as unknown as NextRequest;

afterEach(() => {
  vi.clearAllMocks();
});

describe("PATCH /api/dopamine-menu/[itemId]", () => {
  it("saves new text", async () => {
    expect((await PATCH(request("PATCH", { text: " Dance it out " }), forItem)).status).toBe(200);
    expect(updateDopamineMenuItemText).toHaveBeenCalledWith({}, { userId: "user-1", itemId: "d1", text: "Dance it out" });
    expect(forgetStoredFromRoute).toHaveBeenCalledWith("user-1", ["dopamineMenu"]);
  });

  it("tags it with an intention, or clears the tag", async () => {
    await PATCH(request("PATCH", { intentionId: "i1" }), forItem);
    await PATCH(request("PATCH", { intentionId: null }), forItem);

    expect(vi.mocked(setDopamineMenuItemIntention).mock.calls.map(([, params]) => params.intentionId)).toEqual(["i1", null]);
  });

  it("moves it to a course, or off to Anytime", async () => {
    await PATCH(request("PATCH", { course: "DESSERT" }), forItem);
    await PATCH(request("PATCH", { course: null }), forItem);

    expect(vi.mocked(setDopamineMenuItemCourse).mock.calls.map(([, params]) => params.course)).toEqual(["DESSERT", null]);
  });

  it("answers 404 for an item that isn't this user's, and 400 for nothing to change", async () => {
    vi.mocked(updateDopamineMenuItemText).mockResolvedValueOnce(null);

    expect((await PATCH(request("PATCH", { text: "Mine" }), forItem)).status).toBe(404);
    expect((await PATCH(request("PATCH", {}), forItem)).status).toBe(400);
  });
});

describe("DELETE /api/dopamine-menu/[itemId]", () => {
  it("deletes the item", async () => {
    expect((await DELETE(request("DELETE"), forItem)).status).toBe(200);
    expect(deleteDopamineMenuItem).toHaveBeenCalledWith({}, { userId: "user-1", itemId: "d1" });
  });
});
