"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { appDb } from "@/db/client";
import { getAuth } from "@/lib/auth/auth";
import { signInThrottled } from "@/lib/auth/sign-in";
import { messages } from "@/lib/messages";
import { safeNext } from "@/lib/safe-next";

export type SignInState = { error?: string };

export async function signIn(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  if (!email || !password) return { error: messages.signInFailed };

  // Credential errors share one message, so the form never reveals which
  // emails exist; failures the Partner didn't cause are reported as such.
  const result = await signInThrottled(appDb(), getAuth(), { email, password }, await headers());
  if (!result.ok) return { error: result.error };

  redirect(next);
}
