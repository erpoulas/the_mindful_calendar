import { describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api-client";
import { makeQueryClient } from "@/lib/query-client";
import { accountQuery, settingsQuery, SettingsStore } from "@/lib/settings-store";

vi.mock("@/lib/api-client", () => ({ api: { get: vi.fn(async () => ({})) } }));

const SETTINGS = { timezone: "Europe/London", extraTimezones: ["Asia/Tokyo"], use24HourClock: false };

function setUp() {
  const queryClient = makeQueryClient();
  queryClient.setQueryData(settingsQuery.queryKey, SETTINGS);
  return { queryClient, store: new SettingsStore(queryClient), settings: () => queryClient.getQueryData(settingsQuery.queryKey)! };
}

describe("settingsQuery and accountQuery", () => {
  it("load from their endpoints", async () => {
    const queryClient = makeQueryClient();
    await queryClient.fetchQuery(settingsQuery);
    await queryClient.fetchQuery(accountQuery);

    expect(api.get).toHaveBeenCalledWith("/api/settings");
    expect(api.get).toHaveBeenCalledWith("/api/account");
  });
});

describe("SettingsStore", () => {
  it("changes the time zone", () => {
    const { store, settings } = setUp();

    store.setTimezone("America/Denver");

    expect(settings()).toEqual({ ...SETTINGS, timezone: "America/Denver" });
    expect(store.current()?.timezone).toBe("America/Denver");
  });

  it("changes the calendar display", () => {
    const { store, settings } = setUp();

    store.setDisplay({ extraTimezones: [], use24HourClock: true });

    expect(settings()).toEqual({ timezone: "Europe/London", extraTimezones: [], use24HourClock: true });
  });

  it("reloads everything, since the time zone decides what today is everywhere", async () => {
    const { queryClient, store } = setUp();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    await store.refresh();

    expect(invalidate).toHaveBeenCalledWith();
  });
});
