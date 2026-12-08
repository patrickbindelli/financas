"use server";

import { headers } from "next/headers";

import { messages } from "@/lib/messages";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type RequestResetState = { sent?: boolean; error?: string };

export async function requestPasswordReset(
  _previous: RequestResetState,
  formData: FormData,
): Promise<RequestResetState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: messages.required };

  const origin = (await headers()).get("origin");
  const supabase = await createSupabaseServerClient();
  // The result is ignored on purpose: the answer must not reveal whether an
  // account exists for this email.
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/confirm`,
  });
  return { sent: true };
}
