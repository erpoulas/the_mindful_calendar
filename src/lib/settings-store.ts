import { queryOptions, type QueryClient } from "@tanstack/react-query";
import type { AccountDetails } from "./account-details";
import { api } from "./api-client";
import { StoreArea } from "./store-area";
import type { CalendarDisplaySettings, UserSettings } from "./user-settings";

/** The time zone and calendar display settings, kept in the browser's store. */
export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: () => api.get<UserSettings>("/api/settings"),
});

/** The email, demo flag and Google connection the Account popup shows. */
export const accountQuery = queryOptions({
  queryKey: ["account"],
  queryFn: () => api.get<AccountDetails>("/api/account"),
});

/** The settings in the browser's store; each save shows its change here at once. */
export class SettingsStore extends StoreArea {
  constructor(queryClient: QueryClient) {
    super(queryClient, "settings");
  }

  current() {
    return this.queryClient.getQueryData(settingsQuery.queryKey);
  }

  setTimezone(timezone: string) {
    this.change({ timezone });
  }

  setDisplay(display: CalendarDisplaySettings) {
    this.change(display);
  }

  /** The time zone decides what "today" is and how every time is drawn, so everything reloads. */
  override async refresh() {
    await this.queryClient.invalidateQueries();
  }

  private change(change: Partial<UserSettings>) {
    this.queryClient.setQueryData(settingsQuery.queryKey, (settings) => settings && { ...settings, ...change });
  }
}
