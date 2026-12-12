"use server";

import { UpdateTimezoneSchema } from "@/lib/user-settings-schemas";
import { getUserTimezone, setUserTimezone } from "@/lib/user-settings";
import { searchTimezones, type TimezoneMatch } from "@/lib/timezone-search";
import { getCurrentUserId } from "@/lib/auth";
import { forgetStoredAfterSave } from "@/lib/stored-results";
import { db } from "@/lib/db";

/** Time zone search for the pickers in Account settings ("Boulder" → America/Denver). */
export async function searchTimezonesAction(query: string): Promise<TimezoneMatch[]> {
  await getCurrentUserId(); // signed-in users only
  return searchTimezones(String(query).slice(0, 100));
}

/** Saves the browser's time zone for a user who never picked one, so times don't fall back to UTC. */
export async function saveBrowserTimezoneAction(timezone: string) {
  const validated = UpdateTimezoneSchema.safeParse({ timezone });
  if (!validated.success) return;

  const userId = await getCurrentUserId();
  if (await getUserTimezone(db, userId)) return; // never overwrite a choice

  await setUserTimezone(db, { userId, timezone: validated.data.timezone });
  forgetStoredAfterSave(userId, ["settings","events"]);
}
