import { describe, expect, it } from "vitest";
import {
  backTarget,
  emptyPopupHistory,
  isInnerScreen,
  recordVisit,
  type PopupHistory,
} from "@/lib/popup-history";

function visitAll(...urls: string[]): PopupHistory {
  return urls.reduce(recordVisit, emptyPopupHistory);
}

describe("popup history", () => {
  it("adds each new screen to the end and makes it current", () => {
    expect(visitAll("/a", "/b", "/c")).toEqual({ entries: ["/a", "/b", "/c"], index: 2 });
  });

  it("ignores a repeat of the current screen", () => {
    expect(visitAll("/a", "/b", "/b")).toEqual({ entries: ["/a", "/b"], index: 1 });
  });

  it("steps back when the previous screen is visited, keeping the later ones", () => {
    expect(visitAll("/a", "/b", "/c", "/b")).toEqual({ entries: ["/a", "/b", "/c"], index: 1 });
  });

  it("steps forward when the next screen is visited", () => {
    expect(visitAll("/a", "/b", "/c", "/b", "/c")).toEqual({ entries: ["/a", "/b", "/c"], index: 2 });
  });

  it("drops the forward screens when a new screen is visited after going back", () => {
    expect(visitAll("/a", "/b", "/c", "/b", "/d")).toEqual({ entries: ["/a", "/b", "/d"], index: 2 });
  });
});

describe("isInnerScreen", () => {
  it("is a screen with a ?view=, like Edit project or every list", () => {
    expect(isInnerScreen("/dashboard/projects?view=new")).toBe(true);
    expect(isInnerScreen("/dashboard/quick-lists?view=all")).toBe(true);
    expect(isInnerScreen("/dashboard/intentions?view=edit&id=i1")).toBe(true);
  });

  it("isn't a popup's main screen or one of its tabs", () => {
    expect(isInnerScreen("/dashboard/projects")).toBe(false);
    expect(isInnerScreen("/dashboard/projects?id=p2")).toBe(false);
    expect(isInnerScreen("/dashboard/journals?id=j1")).toBe(false);
  });

  it("isn't the event popup, whose only screen has a ?view=", () => {
    expect(isInnerScreen("/dashboard/event?view=edit&id=e1")).toBe(false);
  });
});

describe("backTarget", () => {
  it("returns from an inner screen to the screen you came from", () => {
    expect(backTarget(visitAll("/dashboard/projects?id=p2", "/dashboard/projects?view=new"))).toBe(
      "/dashboard/projects?id=p2",
    );
  });

  it("closes the popup from a main screen, even after switching tabs", () => {
    expect(backTarget(visitAll("/dashboard/projects?id=p1", "/dashboard/projects?id=p2"))).toBeNull();
  });

  it("closes the popup from an inner screen it was opened on", () => {
    expect(backTarget(visitAll("/dashboard/quick-lists?view=all"))).toBeNull();
    expect(backTarget(emptyPopupHistory)).toBeNull();
  });
});
