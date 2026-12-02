import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const protectedRoutes = ["/dashboard"];
const publicRoutes = ["/login", "/signup", "/forgot-password"];
// /reset-password is deliberately left out of both lists: it's only
// reachable right after a recovery-link click, which leaves the visitor
// authenticated — publicRoutes would immediately bounce them to /dashboard
// before they can set a new password.

// Runs on every request via proxy.ts. Supabase's access token is
// short-lived, so this refreshes it from the (longer-lived) refresh token
// stored in cookies before any page or Server Action reads the session.
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // getClaims() refreshes an expiring token first, then verifies it without
  // a trip to Supabase (see getCurrentUserId in src/lib/auth.ts).
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  const path = request.nextUrl.pathname;
  const isProtectedRoute = protectedRoutes.some((route) =>
    path.startsWith(route),
  );
  const isPublicRoute = publicRoutes.includes(path);

  if (isProtectedRoute && !user && process.env.SKIP_LOGIN !== "true") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // A demo visitor (an anonymous sign-in, see src/lib/demo.ts) can still
  // reach sign up and log in, to make or use a real account.
  if (isPublicRoute && user && !user.is_anonymous) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return response;
}
