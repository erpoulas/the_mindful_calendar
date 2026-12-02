"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { db } from "@/lib/db";
import { deleteDemoAccounts, deleteExpiredDemoAccounts, seedDemoAccount } from "@/lib/demo";
import { createClient } from "@/lib/supabase/server";
import { KnownTimezone } from "@/lib/user-settings-schemas";

/**
 * The /demo page's "Start the demo" button: signs the visitor in with a
 * fresh throwaway account (a Supabase anonymous sign-in), fills it with
 * sample data and opens the calendar with the guided tour. Pressed again
 * from a demo, it starts over with a new account and deletes the old one.
 * Someone signed in to a real account is just sent to their calendar.
 */
export async function startDemoAction(formData: FormData) {
  // The browser's zone, so the sample week matches the visitor's clock.
  const zone = KnownTimezone.safeParse(formData.get("timeZone"));
  const timeZone = zone.success ? zone.data : "UTC";

  const supabase = await createClient();
  const { data: current } = await supabase.auth.getClaims();
  if (current?.claims && !current.claims.is_anonymous) redirect("/dashboard");
  const previousDemoId = current?.claims.sub;
  if (previousDemoId) await supabase.auth.signOut();

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    console.error("Couldn't start a demo account:", error?.message);
    redirect("/demo?error=unavailable");
  }

  await seedDemoAccount(db, { userId: data.user.id, timeZone, now: new Date() });

  // Tidying up old demo accounts can wait until the visitor is on their way.
  after(async () => {
    try {
      if (previousDemoId) await deleteDemoAccounts(db, [previousDemoId]);
      await deleteExpiredDemoAccounts(db, new Date());
    } catch (cleanupError) {
      console.error("Couldn't clean up old demo accounts:", cleanupError);
    }
  });

  // Straight into the guided tour.
  redirect(dashboardRoutes.startTour());
}
