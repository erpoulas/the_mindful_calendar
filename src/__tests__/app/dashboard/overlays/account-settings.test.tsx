import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClientProvider } from "@tanstack/react-query";
import { AccountSettingsView } from "@/app/dashboard/overlays/account-settings";
import { api } from "@/lib/api-client";
import { makeQueryClient } from "@/lib/query-client";
import { accountQuery, settingsQuery } from "@/lib/settings-store";

const boulder = { label: "Boulder, Colorado, US", timezone: "America/Denver", zoneName: "Mountain Time" };
const tokyo = { label: "Tokyo, JP", timezone: "Asia/Tokyo", zoneName: "Japan Time" };

const { address } = vi.hoisted(() => ({ address: { search: "" } }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(address.search),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/app/actions/auth", () => ({ updateEmailAction: vi.fn(), updatePasswordAction: vi.fn() }));
vi.mock("@/app/actions/google-calendar", () => ({ disconnectGoogleCalendarAction: vi.fn() }));
vi.mock("@/app/actions/user-settings", () => ({
  searchTimezonesAction: vi.fn(async (query: string) => (query === "boulder" ? [boulder] : query === "tokyo" ? [tokyo] : [])),
}));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get: vi.fn(() => new Promise(() => {})), put: vi.fn(() => new Promise(() => {})) },
}));

const SETTINGS = { timezone: "Europe/London", extraTimezones: [], use24HourClock: false };
const ACCOUNT = { email: "me@example.com", demo: false, googleConnected: false, googleConfigured: true };

function renderFromStore(account: typeof ACCOUNT | null = ACCOUNT) {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(settingsQuery.queryKey, SETTINGS);
  if (account) queryClient.setQueryData(accountQuery.queryKey, account);
  render(
    <QueryClientProvider client={queryClient}>
      <AccountSettingsView />
    </QueryClientProvider>,
  );
  return { settings: () => queryClient.getQueryData(settingsQuery.queryKey)! };
}

afterEach(() => {
  vi.clearAllMocks();
  address.search = "";
});

describe("AccountSettingsView", () => {
  it("draws the settings and account from the store", () => {
    renderFromStore();

    expect(screen.getByText("Current: Europe/London")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Connect Google Calendar" })).toBeInTheDocument();
    expect(screen.getByText("Current: me@example.com")).toBeInTheDocument();
  });

  it("waits for the account details before drawing", () => {
    renderFromStore(null);

    expect(screen.getByRole("status")).toHaveTextContent("Loading");
  });

  it("leaves out Google, email and password for a demo account", () => {
    renderFromStore({ ...ACCOUNT, demo: true });

    expect(screen.getByText("You're trying the demo")).toBeInTheDocument();
    expect(screen.queryByText("Google Calendar")).not.toBeInTheDocument();
  });

  it("shows how connecting Google went", () => {
    address.search = "google=connected";
    renderFromStore();

    expect(screen.getByText("Connected. Your calendars now sync both ways.")).toBeInTheDocument();
  });

  it("changes the time zone at once when a city is picked", async () => {
    const { settings } = renderFromStore();

    await userEvent.type(screen.getByLabelText("Change timezone"), "boulder");
    await userEvent.click(await screen.findByRole("button", { name: /boulder, colorado/i }));

    expect(settings().timezone).toBe("America/Denver");
    expect(screen.getByText("Current: Boulder, Colorado, US (America/Denver)")).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith("/api/settings/timezone", { timezone: "America/Denver" });
  });

  it("saves the calendar display at once", async () => {
    const { settings } = renderFromStore();

    await userEvent.click(screen.getByLabelText("24-hour (09:00, 14:00)"));
    await userEvent.type(screen.getByLabelText("Extra time zones"), "tokyo");
    await userEvent.click(await screen.findByRole("button", { name: /tokyo/i }));
    await userEvent.click(screen.getByRole("button", { name: "Save calendar display" }));

    await waitFor(() => expect(settings()).toMatchObject({ extraTimezones: ["Asia/Tokyo"], use24HourClock: true }));
    expect(screen.getByText("Saved.")).toBeInTheDocument();
    expect(api.put).toHaveBeenCalledWith("/api/settings/display", { extraTimezones: ["Asia/Tokyo"], clockFormat: "24" });
  });
});
