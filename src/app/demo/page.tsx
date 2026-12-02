import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { StartDemoButton } from "./start-demo-button";

export const metadata: Metadata = {
  title: "Try the demo · The Mindful Planner",
  description: "Try The Mindful Planner without signing up: a sample week to explore and change.",
};

// The public way in to the demo (e.g. from a portfolio): each visitor gets
// their own throwaway account with a sample week (see src/app/actions/demo.ts).
// Starting takes a button press, not just a visit, so link previews and
// search engines don't make accounts.
export default async function DemoPage({ searchParams }: PageProps<"/demo">) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="flex w-full max-w-sm flex-col gap-4">
        <h1 className="font-heading text-4xl uppercase">The Mindful Planner</h1>
        <p className="text-zinc-600">
          A calendar built around your intentions. Try it with a sample week: add events, tick off
          tasks and write in the journal. Nothing you change is kept, and nobody else sees it.
        </p>

        {error && (
          <p className="text-sm text-red-600">The demo isn&apos;t available right now. Please try again later.</p>
        )}

        {claims && !claims.is_anonymous ? (
          <>
            <p className="text-sm text-zinc-600">You&apos;re signed in to your own account.</p>
            <Link href="/dashboard" className={buttonVariants()}>
              Open your planner
            </Link>
          </>
        ) : claims ? (
          <>
            <Link href="/dashboard" className={buttonVariants()}>
              Continue your demo
            </Link>
            <StartDemoButton variant="outline">Start over with a fresh demo</StartDemoButton>
          </>
        ) : (
          <StartDemoButton>Start the demo</StartDemoButton>
        )}

        <p className="text-sm text-zinc-600">
          Want to keep your plans?{" "}
          <Link href="/signup" className="underline">
            Sign up
          </Link>{" "}
          or{" "}
          <Link href="/login" className="underline">
            log in
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
