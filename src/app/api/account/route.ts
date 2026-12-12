import { readAccountDetails } from "@/lib/account-details";
import { apiRoute } from "@/lib/api-route";

/** The email, demo flag and Google connection, for the Account popup. */
export const GET = apiRoute({
  handle: ({ userId }) => readAccountDetails(userId),
});
