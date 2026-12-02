import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render } from "@testing-library/react";
import { SCROLLBAR_LINGER_MS, ScrollbarReveal } from "@/components/scrollbar-reveal";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function renderWithScrollBox() {
  const result = render(
    <>
      <ScrollbarReveal />
      <div data-testid="box" />
    </>,
  );
  return { ...result, box: result.getByTestId("box") };
}

describe("ScrollbarReveal", () => {
  it("marks an element while it scrolls, then unmarks it once it's been still", () => {
    const { box } = renderWithScrollBox();
    expect(box).not.toHaveAttribute("data-scrolling");

    fireEvent.scroll(box);
    expect(box).toHaveAttribute("data-scrolling");

    act(() => vi.advanceTimersByTime(SCROLLBAR_LINGER_MS));
    expect(box).not.toHaveAttribute("data-scrolling");
  });

  it("keeps the mark while scrolling carries on", () => {
    const { box } = renderWithScrollBox();

    fireEvent.scroll(box);
    act(() => vi.advanceTimersByTime(SCROLLBAR_LINGER_MS - 100));
    fireEvent.scroll(box);
    act(() => vi.advanceTimersByTime(SCROLLBAR_LINGER_MS - 100));
    expect(box).toHaveAttribute("data-scrolling");

    act(() => vi.advanceTimersByTime(100));
    expect(box).not.toHaveAttribute("data-scrolling");
  });

  it("stops listening once it's gone", () => {
    const { box, unmount } = renderWithScrollBox();
    const outside = document.createElement("div");
    document.body.append(outside);
    unmount();

    fireEvent.scroll(outside);
    expect(outside).not.toHaveAttribute("data-scrolling");
    expect(box).not.toHaveAttribute("data-scrolling");
    outside.remove();
  });
});
