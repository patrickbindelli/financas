import { expect, type Page } from "@playwright/test";

/** Users created by supabase/seed.sql. */
export const users = {
  partnerA: { email: "ana@financas.test", password: "senha-de-teste" },
  partnerB: { email: "bruno@financas.test", password: "senha-de-teste" },
} as const;

export async function signIn(
  page: Page,
  user: { email: string; password: string } = users.partnerA,
) {
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha").fill(user.password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function goToSignedIn(page: Page, path = "/") {
  await page.goto(path);
  await expect(page).toHaveURL(/\/entrar/);
  await signIn(page);
  await expect(page).not.toHaveURL(/\/entrar/);
}

/** Removes Categories created by tests (named "Teste …"), bypassing RLS. */
export async function deleteTestCategories() {
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
  await admin.from("categories").delete().ilike("name", "Teste%");
}
