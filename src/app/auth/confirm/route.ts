import type { EmailOtpType } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Target of the password-recovery email. Verifies the one-time token on the
 * server, which signs the Partner in on whatever browser opened the link, then
 * sends them to choose a new password.
 */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;

  if (tokenHash && type === "recovery") {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      return NextResponse.redirect(new URL("/redefinir-senha", request.url));
    }
  }
  return NextResponse.redirect(new URL("/recuperar-senha?erro=link", request.url));
}
