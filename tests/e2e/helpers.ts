import { expect, type Locator, type Page } from "@playwright/test";
import { Pool, type QueryResultRow } from "pg";

/** The Partners `pnpm db:seed` creates. */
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
let pool: Pool | undefined;

/** Runs SQL as the database owner, outside any Partner's session. */
async function query<Row extends QueryResultRow>(text: string, values: unknown[] = []) {
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL });
  return (await pool.query<Row>(text, values)).rows;
}

/** Removes Categories created by tests (named "Teste …"). */
export async function deleteTestCategories() {
  // Transactions refer to Categories, so they go first.
  await resetLedger();
  await query("delete from categories where name ilike 'Teste%'");
}

/** The seed Partners' user ids. */
export const partnerIds = {
  partnerA: "00000000-0000-4000-8000-00000000000a",
  partnerB: "00000000-0000-4000-8000-00000000000b",
} as const;

/** Removes every Planned item, Transaction and the Opening balance. */
export async function resetLedger() {
  pool ??= new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query("begin");
    // Planned items in closed Periods refuse to go otherwise.
    await client.query("select set_config('app.skip_plan_window', 'on', true)");
    await client.query("delete from planned_items");
    await client.query("delete from transactions");
    await client.query("delete from opening_balance");
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/** Sets the Opening balance directly, in centavos. */
export async function seedOpeningBalance(amount: number, date: string) {
  await query(
    `insert into opening_balance (id, amount, date) values (true, $1, $2)
     on conflict (id) do update set amount = excluded.amount, date = excluded.date`,
    [amount, date],
  );
}

/** The id of a Category by name. */
export async function categoryId(name: string) {
  const [row] = await query<{ id: string }>("select id from categories where name = $1", [name]);
  if (!row) throw new Error(`No Category named ${name}`);
  return row.id;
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
  const values = { created_by: partnerIds.partnerA, ...row };
  const columns = Object.keys(values);
  const [inserted] = await query<{ id: string }>(
    `insert into transactions (${columns.join(", ")})
     values (${columns.map((_, i) => `$${i + 1}`).join(", ")}) returning id`,
    Object.values(values),
  );
  return inserted.id;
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
  const [row] = await query<{ id: string }>(
    "insert into categories (name, kind) values ($1, 'fixed') returning id",
    [name],
  );
  return row.id;
}

export async function archiveCategory(id: string) {
  await query("update categories set archived_at = now() where id = $1", [id]);
}

/** The amount a Transaction holds now, in centavos, or null once it's gone. */
export async function storedAmount(id: string) {
  const [row] = await query<{ amount: string }>("select amount from transactions where id = $1", [
    id,
  ]);
  return row ? Number(row.amount) : null;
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
