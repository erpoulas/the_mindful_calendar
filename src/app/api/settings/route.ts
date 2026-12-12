import { apiRoute } from "@/lib/api-route";
import { storedSettings } from "@/lib/stored-reads";

/** The time zone and calendar display settings, for the browser's store. */
export const GET = apiRoute({
  handle: ({ userId }) => storedSettings(userId),
});
