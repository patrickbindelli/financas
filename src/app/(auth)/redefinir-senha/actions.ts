"use server";

import { redirect } from "next/navigation";

import { messages } from "@/lib/messages";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SetPasswordState = { error?: string };

const MIN_LENGTH = 8;

export async function setNewPassword(
  _previous: SetPasswordState,
  formData: FormData,
): Promise<SetPasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "");

  if (password.length < MIN_LENGTH) return { error: messages.passwordTooShort };
  if (password !== confirmation) return { error: messages.passwordsDontMatch };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: messages.unexpected };

  redirect("/");
}
