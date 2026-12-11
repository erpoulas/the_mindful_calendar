import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Landing point for the password-reset link Supabase emails out. Exchanges
// it for a real session, then hands off to wherever the flow goes next.
// The link carries token_hash and type when Supabase's "Reset password"
// email template is set up as the README says; its default template sends
// a code instead, which works when it's opened in the browser that asked.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if ((tokenHash && type) || code) {
    const supabase = await createClient();
    const { error } =
      tokenHash && type
        ? await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
        : await supabase.auth.exchangeCodeForSession(code!);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // An old, used or broken link: back to ask for a new one, saying why.
  return NextResponse.redirect(`${origin}/forgot-password?error=invalid-link`);
}
