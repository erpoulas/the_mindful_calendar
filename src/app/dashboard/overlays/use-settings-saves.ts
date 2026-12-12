"use client";

import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { SettingsStore } from "@/lib/settings-store";
import type { CalendarDisplaySettings } from "@/lib/user-settings";
import { useStoreSave } from "../use-store-save";

const settingsStore = (queryClient: QueryClient) => new SettingsStore(queryClient);

/** The Account popup's settings: each shows at once and saves in the background. */
export function useSettingsSaves() {
  const setTimezone = useStoreSave({
    store: settingsStore,
    send: (timezone: string) => api.put("/api/settings/timezone", { timezone }),
    show: (store, timezone) => {
      store.setTimezone(timezone);
      return timezone;
    },
    failed: (timezone) => `Couldn't change your time zone to ${timezone}. It's back as it was.`,
    // The server works out "today" and this week in the saved time zone.
    redrawPage: true,
  });
  const setDisplay = useStoreSave({
    store: settingsStore,
    send: ({ extraTimezones, use24HourClock }: CalendarDisplaySettings) =>
      api.put("/api/settings/display", { extraTimezones, clockFormat: use24HourClock ? "24" : "12" }),
    show: (store, display) => {
      store.setDisplay(display);
      return "";
    },
    failed: () => "Couldn't save your calendar display. It's back as it was.",
  });

  return {
    setTimezone: (timezone: string) => setTimezone.mutate(timezone),
    setDisplay: (display: CalendarDisplaySettings) => setDisplay.mutate(display),
  };
}
