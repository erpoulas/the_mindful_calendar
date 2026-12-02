import { disconnectGoogleCalendarAction } from "@/app/actions/google-calendar";
import { Button, buttonVariants } from "@/components/ui/button";
import Link from "next/link";
import { getCurrentUserId, isDemoUser } from "@/lib/auth";
import { dashboardRoutes } from "@/lib/dashboard-routes";
import { storedSettings } from "@/lib/stored-reads";
import { createClient } from "@/lib/supabase/server";
import { db } from "@/lib/db";
import { isGoogleCalendarConfigured } from "@/lib/google-calendar";
import { getGoogleConnection } from "@/lib/google-connections";
import {
  CalendarDisplayForm,
  ChangeEmailForm,
  ChangePasswordForm,
  TimezoneForm,
} from "./account-settings-forms";

export async function AccountSettingsView({ googleOutcome }: { googleOutcome?: string }) {
  const userId = await getCurrentUserId();
  const supabase = await createClient();

  const [{ timezone, ...calendarDisplay }, { data }, googleConnection, demo] = await Promise.all([
    storedSettings(userId),
    supabase.auth.getUser(),
    getGoogleConnection(db, userId),
    isDemoUser(),
  ]);

  // A demo account is thrown away after a day, so it has no Google
  // connection, email or password to manage.
  if (demo) {
    return (
      <div className="flex flex-col gap-6">
        <DemoAccountNote />
        <TimezoneForm currentTimezone={timezone ?? "UTC"} />
        <CalendarDisplayForm {...calendarDisplay} />
        <ReplayTourSection />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <GoogleCalendarSection connected={googleConnection !== null} outcome={googleOutcome} />
      <TimezoneForm currentTimezone={timezone ?? "UTC"} />
      <CalendarDisplayForm {...calendarDisplay} />
      <ChangeEmailForm currentEmail={data.user?.email ?? ""} />
      <ChangePasswordForm />
      <ReplayTourSection />
    </div>
  );
}

/** Starts the guided tour again, on the calendar (closing this popup). */
function ReplayTourSection() {
  return (
    <section className="flex flex-col gap-3 rounded border p-4">
      <h2 className="text-lg font-medium">Guided tour</h2>
      <p className="text-sm text-muted-foreground">A quick walk around the planner.</p>
      <Link href={dashboardRoutes.startTour()} className={buttonVariants({ variant: "outline" })}>
        Replay the tour
      </Link>
    </section>
  );
}

function DemoAccountNote() {
  return (
    <section className="flex flex-col gap-3 rounded border p-4">
      <h2 className="text-lg font-medium">You&apos;re trying the demo</h2>
      <p className="text-sm text-muted-foreground">
        This sample account is deleted after a day. Sign up for your own account to keep your plans
        and sync them with Google Calendar.
      </p>
      <Link href="/signup" className={buttonVariants()}>
        Sign up
      </Link>
    </section>
  );
}

// Shown once after returning from Google, keyed by the ?google= param the
// callback route adds.
const OUTCOME_MESSAGES: Record<string, { text: string; success: boolean }> = {
  connected: { text: "Connected. Your calendars now sync both ways.", success: true },
  cancelled: { text: "Connecting was cancelled.", success: false },
  error: { text: "Couldn't connect to Google Calendar. Please try again.", success: false },
};

function GoogleCalendarSection({ connected, outcome }: { connected: boolean; outcome?: string }) {
  const message = outcome ? OUTCOME_MESSAGES[outcome] : undefined;

  return (
    <section className="flex flex-col gap-3 rounded border p-4">
      <h2 className="text-lg font-medium">Google Calendar</h2>
      <p className="text-sm text-muted-foreground">
        {connected
          ? "Syncing both ways with your main Google calendar each time this calendar loads. Intention and project links stay here; journal writing never leaves the app."
          : "Sync both ways with your main Google calendar. Your upcoming events here are sent to Google, and Google's events show up here."}
      </p>

      {message && (
        <p className={`text-sm ${message.success ? "text-green-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}

      {connected ? (
        <form action={disconnectGoogleCalendarAction}>
          <Button type="submit" variant="outline" className="w-full">
            Disconnect Google Calendar
          </Button>
        </form>
      ) : isGoogleCalendarConfigured() ? (
        // A plain <a>, not next/link: this leaves the app for Google's page,
        // so it must be a full page load rather than a client-side navigation.
        <a href="/auth/google" className={buttonVariants()}>
          Connect Google Calendar
        </a>
      ) : (
        <p className="text-sm text-red-600">
          Not set up yet: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI are missing
          from .env.
        </p>
      )}
    </section>
  );
}
