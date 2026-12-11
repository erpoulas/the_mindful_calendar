import type { QueryClient } from "@tanstack/react-query";
import type { StoredArea } from "./stored-results";

/**
 * One area of the browser's store (every query key starting with the
 * area's name, like ["events", ...]). A save changes it at once, and if the
 * save fails, the snapshot taken first puts it back. Each feature's store
 * builds on this with its own changes (see CalendarEventStore).
 */
export class StoreArea {
  constructor(
    protected readonly queryClient: QueryClient,
    readonly area: StoredArea,
  ) {}

  protected get filter() {
    return { queryKey: [this.area] };
  }

  /** Stops loads on their way, so an answer sent before a change can't wipe it off the screen. */
  async stopLoads() {
    await this.queryClient.cancelQueries(this.filter);
  }

  /** Copies everything in the area; calling the result puts it all back. */
  snapshot(): () => void {
    const copies = this.queryClient.getQueriesData(this.filter);
    return () => {
      for (const [queryKey, data] of copies) this.queryClient.setQueryData(queryKey, data);
    };
  }

  /** Reloads what's on screen (and the rest when next shown), to match what the server saved. */
  async refresh() {
    await this.queryClient.invalidateQueries(this.filter);
  }
}
