import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { DndContext } from "@dnd-kit/core";
import { PostItColumn, PostItsPopOut } from "@/app/dashboard/post-it-column";
import { api } from "@/lib/api-client";
import { postItsQuery, type StoredPostIt } from "@/lib/post-its-store";
import { makeQueryClient } from "@/lib/query-client";

const { address } = vi.hoisted(() => ({ address: { search: "" } }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(address.search),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), post: vi.fn(() => new Promise(() => {})), patch: vi.fn(() => new Promise(() => {})), delete: vi.fn(() => new Promise(() => {})) },
}));

const POST_ITS: StoredPostIt[] = [
  { id: "p1", text: "Buy stamps", order: 0, createdAt: new Date("2026-12-01T00:00:00Z") },
  { id: "p2", text: "Call mum", order: 1, createdAt: new Date("2026-12-02T00:00:00Z") },
];

function renderWithStore(ui: React.ReactNode) {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(postItsQuery.queryKey, POST_ITS);
  render(
    <QueryClientProvider client={queryClient}>
      <DndContext>{ui}</DndContext>
    </QueryClientProvider>,
  );
  return { postIts: () => queryClient.getQueryData(postItsQuery.queryKey)! };
}

afterEach(() => {
  vi.clearAllMocks();
  address.search = "";
});

describe("PostItColumn", () => {
  it("draws the post-its from the browser's store", () => {
    renderWithStore(<PostItColumn />);

    expect(screen.getByText("Buy stamps")).toBeInTheDocument();
    expect(screen.getByText("Call mum")).toBeInTheDocument();
  });

  it("adds a typed post-it at once and goes back to the create card", async () => {
    const { postIts } = renderWithStore(<PostItColumn />);

    fireEvent.click(screen.getByRole("button", { name: "Create new post-it" }));
    const box = screen.getByPlaceholderText("Type a note...");
    fireEvent.change(box, { target: { value: " Water plants " } });
    fireEvent.submit(box);

    expect(await screen.findByText("Water plants")).toBeInTheDocument();
    expect(postIts()).toHaveLength(3);
    expect(api.post).toHaveBeenCalledWith("/api/post-its", { id: postIts()[2].id, text: "Water plants" });
    expect(screen.getByRole("button", { name: "Create new post-it" })).toBeInTheDocument();
  });

  it("rewords a post-it at once", async () => {
    renderWithStore(<PostItColumn />);

    fireEvent.click(screen.getByText("Buy stamps"));
    const box = screen.getByRole("textbox", { name: "Post-it text" });
    fireEvent.change(box, { target: { value: "Buy more stamps" } });
    fireEvent.submit(box);

    expect(await screen.findByText("Buy more stamps")).toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledWith("/api/post-its/p1", { text: "Buy more stamps" });
  });

  it("takes a removed post-it off at once", async () => {
    renderWithStore(<PostItColumn />);

    fireEvent.click(screen.getAllByRole("button", { name: "Dismiss post-it" })[1]);

    await waitFor(() => expect(screen.queryByText("Call mum")).not.toBeInTheDocument());
    expect(api.delete).toHaveBeenCalledWith("/api/post-its/p2");
  });
});

describe("PostItsPopOut", () => {
  it("opens from the address, with every post-it", () => {
    address.search = "panel=postits";
    renderWithStore(<PostItsPopOut />);

    expect(screen.getByText("Buy stamps")).toBeInTheDocument();
  });

  it("stays shut on other addresses", () => {
    renderWithStore(<PostItsPopOut />);

    expect(screen.queryByText("Buy stamps")).not.toBeInTheDocument();
  });
});
