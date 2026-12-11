import { apiRoute } from "@/lib/api-route";
import { storedProjectSessions } from "@/lib/stored-reads";

/** The timed calendar events linked to projects (each project's time put in), for the browser's store. */
export const GET = apiRoute({
  handle: ({ userId }) => storedProjectSessions(userId),
});
