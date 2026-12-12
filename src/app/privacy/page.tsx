import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy policy · The Mindful Planner",
  description: "What The Mindful Planner keeps, why, and how to have it deleted.",
};

const CONTACT_EMAIL = "privacy@mindfulplanner.app";
const LAST_UPDATED = "12 December 2026";

const GOOGLE_USER_DATA_POLICY = "https://developers.google.com/terms/api-services-user-data-policy";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

// Public (src/lib/supabase/session.ts only guards /dashboard): Google needs
// this link before the Google Calendar connection can be published.
export default function PrivacyPage() {
  const email = (
    <a href={`mailto:${CONTACT_EMAIL}`} className="underline">
      {CONTACT_EMAIL}
    </a>
  );

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-6 py-12 text-zinc-700">
      <div className="flex flex-col gap-1">
        <h1 className="font-heading text-4xl text-foreground uppercase">Privacy policy</h1>
        <p className="text-sm">The Mindful Planner · Last updated {LAST_UPDATED}</p>
      </div>

      <Section title="What we keep">
        <ul className="list-disc space-y-1 pl-5">
          <li>Your account: your email address, and your password, which our sign-in provider stores scrambled so nobody can read it.</li>
          <li>What you put in the planner: intentions, events, projects, journals, lists, post-its, your dopamine menu and affirmations, and settings such as your time zone.</li>
          <li>If you connect Google Calendar, the keys Google gives us to reach your calendar.</li>
        </ul>
        <p>We use these only to run the planner for you.</p>
      </Section>

      <Section title="Google Calendar">
        <p>
          Connecting Google Calendar is optional. If you do, the planner reads and changes the events in your Google
          Calendar to keep the two calendars the same, and asks for access to your calendar events only. For a
          journal&apos;s events it sends only the journal&apos;s name, never what you write.
        </p>
        <p>
          Disconnecting in Account settings deletes the keys and cancels the access with Google. You can also remove it
          from your Google Account&apos;s security settings at any time.
        </p>
        <p>
          The Mindful Planner&apos;s use and transfer of information received from Google APIs adheres to the{" "}
          <a href={GOOGLE_USER_DATA_POLICY} className="underline">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. Your Google data is never used for ads, never sold, and never read by
          a person unless you ask us to, or the law or keeping the service secure requires it.
        </p>
      </Section>

      <Section title="Where it's kept">
        <p>
          Your data is stored by Supabase (our database and sign-in provider), and the planner runs on Vercel. They keep it
          for us and may not use it for anything else.
        </p>
      </Section>

      <Section title="What we don't do">
        <p>
          No ads, no selling or sharing your data, and no tracking you on other sites. Cookies are used only to keep you
          signed in, to secure connecting Google Calendar, and to remember small choices, like hiding a banner.
        </p>
      </Section>

      <Section title="Deleting your data">
        <p>Email {email} from your account&apos;s address, and we&apos;ll delete your account and everything in it.</p>
      </Section>

      <Section title="Changes and questions">
        <p>If this policy changes, the date at the top changes too. Questions are welcome at {email}.</p>
      </Section>

      <Link href="/login" className="text-sm underline">
        ← Back to the planner
      </Link>
    </main>
  );
}
