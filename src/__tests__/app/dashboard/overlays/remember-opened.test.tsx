import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { RememberOpened } from "@/app/dashboard/overlays/remember-opened";

describe("RememberOpened", () => {
  it("records the thing as opened once it's on screen, not when its page is only loaded ahead", () => {
    const action = vi.fn(async () => {});
    const { rerender } = render(<RememberOpened id="q1" action={action} />);

    expect(action).toHaveBeenCalledExactlyOnceWith("q1");

    // Showing it again (e.g. after a save) doesn't count twice; another one does.
    rerender(<RememberOpened id="q1" action={action} />);
    rerender(<RememberOpened id="q2" action={action} />);
    expect(action.mock.calls).toEqual([["q1"], ["q2"]]);
  });
});
