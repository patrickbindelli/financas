"use server";

import { redirect } from "next/navigation";

import { signInFailure } from "@/lib/auth/sign-in-failure";
import { messages } from "@/lib/messages";
import { safeNext } from "@/lib/safe-next";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SignInState = { error?: string };

export async function signIn(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  if (!email || !password) return { error: messages.signInFailed };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  // Credential errors share one message, so the form never reveals which
  // emails exist; failures the Partner didn't cause are reported as such.
  if (error) return { error: signInFailure(error) };

  redirect(next);
}
