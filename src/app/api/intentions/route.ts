import { apiRoute } from "@/lib/api-route";
import { storedIntentions } from "@/lib/stored-reads";

/** The user's intentions, for the browser's store (names and colors for tags and pickers). */
export const GET = apiRoute({
  handle: ({ userId }) => storedIntentions(userId),
});
