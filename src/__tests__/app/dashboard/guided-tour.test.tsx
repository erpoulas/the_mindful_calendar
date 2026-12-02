import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { TOUR_STEPS } from "@/lib/guided-tour";

const replace = vi.fn();
// The same object every render, like Next's own router.
const router = { replace };
let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(search),
}));

const { GuidedTour } = await import("@/app/dashboard/guided-tour");

beforeEach(() => {
  replace.mockClear();
});

afterEach(() => {
  search = "";
  document.body.innerHTML = "";
});

function startTour(params = "tour=start") {
  search = params;
  return render(<GuidedTour />);
}

describe("GuidedTour", () => {
  it("shows nothing without ?tour=start", () => {
    render(<GuidedTour />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("starts on the welcome step and takes the param off the address", () => {
    startTour("mode=month&tour=start");

    expect(screen.getByRole("dialog", { name: TOUR_STEPS[0].title })).toBeInTheDocument();
    expect(screen.getByText(`1 of ${TOUR_STEPS.length}`)).toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith("/dashboard?mode=month", { scroll: false });
  });

  it("moves through the steps with the buttons and the arrow keys", () => {
    startTour();

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("dialog", { name: TOUR_STEPS[1].title })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByRole("dialog", { name: TOUR_STEPS[2].title })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(screen.getByRole("dialog", { name: TOUR_STEPS[0].title })).toBeInTheDocument();
  });

  it("closes with Skip tour or Escape", () => {
    const { unmount } = startTour();
    fireEvent.click(screen.getByRole("button", { name: "Skip tour" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    unmount();

    startTour();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("ends with Done on the last step", () => {
    startTour();
    for (let i = 1; i < TOUR_STEPS.length; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByText(`${TOUR_STEPS.length} of ${TOUR_STEPS.length}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lights up the element a step talks about, when it's on the page", () => {
    const target = document.createElement("div");
    target.dataset.tour = TOUR_STEPS[1].target!;
    target.getBoundingClientRect = () => ({ top: 100, left: 20, width: 200, height: 80 }) as DOMRect;
    document.body.append(target);
    startTour();

    expect(screen.queryByTestId("tour-highlight")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByTestId("tour-highlight")).toHaveStyle({ top: "94px", left: "14px", width: "212px" });
  });
});
