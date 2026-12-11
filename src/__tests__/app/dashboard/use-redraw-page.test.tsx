import { afterEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { redrawPageAction } from "@/app/actions/redraw-page";
import { useRedrawPage } from "@/app/dashboard/use-redraw-page";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/actions/redraw-page", () => ({ redrawPageAction: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("useRedrawPage", () => {
  it("refreshes the calendar page as usual", () => {
    window.history.replaceState(null, "", "/dashboard?mode=month");

    renderHook(() => useRedrawPage()).result.current();

    expect(refresh).toHaveBeenCalledOnce();
    expect(redrawPageAction).not.toHaveBeenCalled();
  });

  it("under a popup, asks through a server action so the calendar comes back too", () => {
    window.history.replaceState(null, "", "/dashboard/intentions?view=detail&id=i1");

    renderHook(() => useRedrawPage()).result.current();

    expect(redrawPageAction).toHaveBeenCalledOnce();
    expect(refresh).not.toHaveBeenCalled();
  });
});
