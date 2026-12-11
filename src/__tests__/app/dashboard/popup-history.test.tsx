import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PopupBackButton, PopupHistoryProvider } from "@/app/dashboard/popup-history";

const { location, push, close } = vi.hoisted(() => ({
  location: { pathname: "/dashboard", search: "" },
  push: vi.fn(),
  close: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => location.pathname,
  useSearchParams: () => new URLSearchParams(location.search),
  useRouter: () => ({ push }),
}));

function tree() {
  return (
    <PopupHistoryProvider>
      <PopupBackButton onClose={close} />
    </PopupHistoryProvider>
  );
}

/** Renders on the first URL, then moves through the rest. */
function visit(...urls: string[]) {
  const [first, ...rest] = urls;
  setUrl(first);
  const view = render(tree());
  for (const url of rest) {
    setUrl(url);
    view.rerender(tree());
  }
  return view;
}

function setUrl(url: string) {
  const [pathname, search = ""] = url.split("?");
  location.pathname = pathname;
  location.search = search;
}

const back = () => screen.getByRole("button", { name: "Back" });

beforeEach(() => {
  push.mockReset();
  close.mockReset();
});

describe("PopupBackButton", () => {
  it("closes the popup from its first screen", () => {
    visit("/dashboard/projects");

    fireEvent.click(back());

    expect(close).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("is the only button: there's no Forward", () => {
    visit("/dashboard/projects", "/dashboard/projects?view=all", "/dashboard/projects");

    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("returns from an inner screen to the screen you came from", () => {
    visit("/dashboard/projects?id=p2", "/dashboard/projects?view=new");

    fireEvent.click(back());

    expect(push).toHaveBeenCalledWith("/dashboard/projects?id=p2");
    expect(close).not.toHaveBeenCalled();
  });

  it("closes the popup after switching tabs", () => {
    visit("/dashboard/quick-lists?id=l1", "/dashboard/quick-lists?id=l2");

    fireEvent.click(back());

    expect(close).toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("closes the popup from another popup opened inside it", () => {
    visit("/dashboard/projects?id=p1", "/dashboard/event?view=new&title=Draft");

    fireEvent.click(back());

    expect(close).toHaveBeenCalled();
  });
});
