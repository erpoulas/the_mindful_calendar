import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase/server";

// Central place every Server Component/Action asks "who's logged in?" —
// redirects to /login if nobody is. cache() avoids re-checking the session
// multiple times within the same render pass.
//
// getClaims() checks the login token's signature right here on the server,
// with no trip to Supabase (getUser() made one on every click). It only
// falls back to asking Supabase if the project still signs tokens with the
// old shared secret.
export const getCurrentUserId = cache(async () => {
  const userId = await findCurrentUserId();
  if (!userId) redirect("/login");
  return userId;
});

/** The same check, answering null instead of redirecting (for endpoints the browser calls). */
export const findCurrentUserId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (userId) return userId;

  // Demo mode: start the dev server with SKIP_LOGIN=true to browse the UI
  // without an account. Everything is saved under one shared demo user.
  return process.env.SKIP_LOGIN === "true" ? "demo-user" : null;
});

/**
 * Whether this visitor is trying the demo: /demo signs each one in
 * anonymously, with a throwaway account (see src/lib/demo.ts). Demo
 * accounts can't connect Google Calendar or change an email or password.
 */
export const isDemoUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return data?.claims.is_anonymous === true;
});

/** The signed-in user's email, from their login token (no trip to Supabase); "" for demo visitors. */
export const currentEmail = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return typeof data?.claims.email === "string" ? data.claims.email : "";
});
