import { expect, type Locator, type Page } from "@playwright/test";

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

function admin() {
  return import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
      auth: { persistSession: false },
    }),
  );
}

/** Removes Categories created by tests (named "Teste …"), bypassing RLS. */
export async function deleteTestCategories() {
  // Transactions refer to Categories, so they go first.
  await resetLedger();
  await (await admin()).from("categories").delete().ilike("name", "Teste%");
}

/** The seed Partners' user ids. */
export const partnerIds = {
  partnerA: "00000000-0000-4000-8000-00000000000a",
  partnerB: "00000000-0000-4000-8000-00000000000b",
} as const;

/** Removes every Planned item, Transaction and the Opening balance, bypassing RLS. */
export async function resetLedger() {
  const db = await admin();
  await db.from("planned_items").delete().not("id", "is", null);
  await db.from("transactions").delete().not("id", "is", null);
  await db.from("opening_balance").delete().eq("id", true);
}

/** Sets the Opening balance directly, in centavos. */
export async function seedOpeningBalance(amount: number, date: string) {
  const { error } = await (await admin())
    .from("opening_balance")
    .upsert({ id: true, amount, date });
  if (error) throw new Error(error.message);
}

/** The id of a Category by name. */
export async function categoryId(name: string) {
  const { data, error } = await (await admin())
    .from("categories")
    .select("id")
    .eq("name", name)
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

/** Records a Transaction directly, as Ana unless `created_by` says otherwise. */
export async function seedTransaction(row: {
  kind: "income" | "expense";
  amount: number;
  date: string;
  period?: string;
  description?: string;
  category_id?: string;
  earner_id?: string;
  /** An Expense's Spender; none means the couple. */
  spender_id?: string;
  created_by?: string;
}) {
  const { data, error } = await (await admin())
    .from("transactions")
    .insert({ created_by: partnerIds.partnerA, ...row })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

/** A date `n` days before today in São Paulo, as `aaaa-mm-dd`. */
export function daysAgo(n: number) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
  const [year, month, day] = today.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

/** Matches a formatted BRL amount, whatever space the formatter puts after "R$". */
export function brl(text: string) {
  const [sign, digits] = text.startsWith("-") ? ["-", text.slice(1)] : ["", text];
  return new RegExp(`^${sign}R\\$\\s${digits.replaceAll(".", "\\.")}$`);
}

/** Creates a Category named "Teste …" (removed by deleteTestCategories). */
export async function seedCategory(name: string) {
  const { data, error } = await (await admin())
    .from("categories")
    .insert({ name, kind: "fixed" })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

export async function archiveCategory(id: string) {
  const { error } = await (await admin())
    .from("categories")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

/** The amount a Transaction holds now, in centavos, or null once it's gone. */
export async function storedAmount(id: string) {
  const { data } = await (await admin())
    .from("transactions")
    .select("amount")
    .eq("id", id)
    .maybeSingle();
  return (data?.amount as number | undefined) ?? null;
}

/** Types an amount as a Partner does on the bank-style field: digits only, `4590` for R$ 45,90. */
export async function typeAmount(field: Locator, digits: string) {
  await field.clear();
  await field.pressSequentially(digits);
}

/** Picks a Category in a form's Category field by typing its name and choosing it. */
export async function chooseCategory(form: Locator, name: string) {
  const field = form.getByLabel("Categoria", { exact: true });
  await field.fill(name);
  await form.page().getByRole("option", { name, exact: true }).click();
  await expect(field).toHaveValue(name);
}
