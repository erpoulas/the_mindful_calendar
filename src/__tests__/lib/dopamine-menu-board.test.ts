import { describe, expect, it, vi } from "vitest";
import { readDopamineMenu } from "@/lib/dopamine-menu-board";

vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/stored-reads", () => ({
  storedDopamineMenuItems: vi.fn(async () => [
    { id: "d1", text: "Dance", intentionId: "i1", course: "APPETIZER", userId: "user-1", createdAt: new Date() },
    { id: "d2", text: "Walk", intentionId: null, course: null, userId: "user-1", createdAt: new Date() },
  ]),
}));

describe("readDopamineMenu", () => {
  it("gives the menu's items and a random one to suggest", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.9);

    expect(await readDopamineMenu("user-1")).toEqual({
      items: [
        { id: "d1", text: "Dance", intentionId: "i1", course: "APPETIZER" },
        { id: "d2", text: "Walk", intentionId: null, course: null },
      ],
      pickId: "d2",
    });
  });
});
