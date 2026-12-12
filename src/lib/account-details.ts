import { currentEmail, isDemoUser } from "./auth";
import { db } from "./db";
import { isGoogleCalendarConfigured } from "./google-calendar";
import { getGoogleConnection } from "./google-connections";

/** What the Account popup shows besides the settings, as kept in the browser's store. */
export type AccountDetails = {
  email: string;
  /** A /demo visitor's throwaway account: no Google, email or password to manage. */
  demo: boolean;
  googleConnected: boolean;
  /** Whether connecting Google can work here (its env vars are set). */
  googleConfigured: boolean;
};

/** `known` holds what the caller already read, so it isn't read twice. */
export async function readAccountDetails(
  userId: string,
  known?: { demo: boolean; googleConnected: boolean },
): Promise<AccountDetails> {
  const [email, demo, googleConnected] = await Promise.all([
    currentEmail(),
    known?.demo ?? isDemoUser(),
    known?.googleConnected ?? getGoogleConnection(db, userId).then((connection) => connection !== null),
  ]);
  return { email, demo, googleConnected, googleConfigured: isGoogleCalendarConfigured() };
}
