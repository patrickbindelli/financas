import { expect, type Page, test } from "@playwright/test";

import { currentPeriod, formatDate, formatPeriod, shiftPeriod } from "@/lib/dates/dates";

import {
  archiveCategory,
  brl,
  categoryId,
  daysAgo,
  deleteTestCategories,
  goToSignedIn,
  partnerIds,
  seedCategory,
  seedOpeningBalance,
  seedTransaction,
  signIn,
  storedAmount,
  users,
  typeAmount,
} from "./helpers";

test.beforeEach(async () => {
  await deleteTestCategories(); // also resets the ledger
});
test.afterAll(deleteTestCategories);

const totals = (page: Page, period: string) =>
  page.getByRole("region", { name: formatPeriod(period) });

const transaction = (page: Page, name: RegExp | string) =>
  page.getByRole("main").getByRole("link", { name });

const dateHeadings = (page: Page) => page.getByRole("main").getByRole("heading", { level: 3 });

/** A date in the Current Period, `n` days before today, never before it starts. */
function inCurrentPeriod(n: number) {
  const date = daysAgo(n);
  return date >= shiftPeriod(currentPeriod(), -1).slice(0, 8) + "28" ? date : daysAgo(0);
}

test("opens on the Current Period, newest first, grouped by date", async ({ page }) => {
  await seedOpeningBalance(0, daysAgo(60));
  const mercado = await categoryId("Mercado");
  const today = daysAgo(0);
  const earlier = inCurrentPeriod(1);
  await seedTransaction({ kind: "expense", amount: 1000, date: earlier, category_id: mercado, description: "Primeira" });
  await seedTransaction({ kind: "expense", amount: 2000, date: today, category_id: mercado, description: "Segunda" });
  await seedTransaction({ kind: "income", amount: 5000, date: today, earner_id: partnerIds.partnerA });

  await goToSignedIn(page, "/transacoes");
  await expect(page.getByRole("heading", { level: 2, name: formatPeriod(currentPeriod()) })).toBeVisible();
  const summary = totals(page, currentPeriod());
  await expect(summary.getByLabel("Receitas")).toHaveText(brl("50,00"));
  await expect(summary.getByLabel("Despesas")).toHaveText(brl("30,00"));
  await expect(summary.getByLabel("Sobra")).toHaveText(brl("20,00"));

  const dates = [...new Set([today, earlier])].map(formatDate);
  await expect(dateHeadings(page)).toHaveText(dates);
  await expect(transaction(page, /Receita de Ana/)).toBeVisible();
  const names = await page.getByRole("main").getByRole("link", { name: /Primeira|Segunda/ }).allTextContents();
  expect(names[0]).toContain("Segunda");
});

test("browses from the Opening balance's Period to the one after the current", async ({ page }) => {
  const first = shiftPeriod(currentPeriod(), -1);
  await seedOpeningBalance(0, first.slice(0, 8) + "10");

  await goToSignedIn(page, "/transacoes");
  await page.getByRole("link", { name: "Próximo período" }).click();
  await expect(page.getByRole("heading", { level: 2, name: formatPeriod(shiftPeriod(currentPeriod(), 1)) })).toBeVisible();
  await expect(page.getByRole("link", { name: "Próximo período" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Próximo período" })).toBeDisabled();

  await page.getByRole("link", { name: "Período anterior" }).click();
  await expect(page.getByRole("heading", { level: 2, name: formatPeriod(currentPeriod()) })).toBeVisible();
  await page.getByRole("link", { name: "Período anterior" }).click();
  await expect(page.getByRole("heading", { level: 2, name: formatPeriod(first) })).toBeVisible();
  await expect(page.getByRole("button", { name: "Período anterior" })).toBeDisabled();

  // A Period out of range in the URL is brought back into it.
  await page.goto("/transacoes?periodo=2000-01");
  await expect(page.getByRole("heading", { level: 2, name: formatPeriod(first) })).toBeVisible();
});

test("lists a moved salary in the Period it was moved to", async ({ page }) => {
  // The last day of the month before last opens the previous Period; moved one ahead.
  const previous = shiftPeriod(currentPeriod(), -1);
  const lastDay = new Date(`${previous}T12:00:00Z`);
  lastDay.setUTCDate(0);
  const date = lastDay.toISOString().slice(0, 10);
  await seedOpeningBalance(0, daysAgo(90));
  await seedTransaction({
    kind: "income",
    amount: 800_000,
    date,
    period: currentPeriod(),
    description: "Salário",
    earner_id: partnerIds.partnerB,
  });

  await goToSignedIn(page, "/transacoes");
  await expect(transaction(page, /Salário/)).toBeVisible();
  await page.getByRole("link", { name: "Período anterior" }).click();
  await expect(page.getByRole("heading", { level: 2, name: formatPeriod(previous) })).toBeVisible();
  await expect(transaction(page, /Salário/)).toHaveCount(0);
});

test("filters by Category, Earner and text without changing the totals", async ({ page }) => {
  await seedOpeningBalance(0, daysAgo(60));
  const date = daysAgo(0);
  await seedTransaction({ kind: "expense", amount: 1000, date, category_id: await categoryId("Mercado"), description: "Feira" });
  await seedTransaction({ kind: "expense", amount: 2000, date, category_id: await categoryId("Farmácia"), description: "Farmácia São João" });
  await seedTransaction({ kind: "income", amount: 3000, date, earner_id: partnerIds.partnerA });
  await seedTransaction({ kind: "income", amount: 4000, date, earner_id: partnerIds.partnerB });

  await goToSignedIn(page, "/transacoes");
  const summary = totals(page, currentPeriod());
  await expect(summary.getByLabel("Despesas")).toHaveText(brl("30,00"));

  await page.getByLabel("Categoria").selectOption("Mercado");
  await expect(transaction(page, /Feira/)).toBeVisible();
  await expect(transaction(page, /Farmácia São João|Receita/)).toHaveCount(0);
  await expect(summary.getByLabel("Despesas")).toHaveText(brl("30,00"));
  await expect(page).toHaveURL(/categoria=/);

  // Kept on reload.
  await page.reload();
  await expect(page.getByLabel("Categoria").locator("option:checked")).toHaveText("Mercado");
  await expect(transaction(page, /Farmácia São João/)).toHaveCount(0);

  // Right after the reload, React may not have hydrated the select yet.
  await expect(async () => {
    await page.getByLabel("Categoria").selectOption("Todas");
    await expect(page).not.toHaveURL(/categoria=/, { timeout: 1000 });
  }).toPass();
  await page.getByLabel("Buscar").fill("farmacia");
  await expect(transaction(page, /Farmácia São João/)).toBeVisible();
  await expect(transaction(page, /Feira/)).toHaveCount(0);

  await page.getByLabel("Buscar").fill("");
  await page.getByLabel("Quem recebeu").selectOption("Bruno");
  await expect(transaction(page, /Receita de Bruno/)).toBeVisible();
  await expect(transaction(page, /Receita de Ana|Feira|Farmácia/)).toHaveCount(0);
  await expect(summary.getByLabel("Receitas")).toHaveText(brl("70,00"));
});

test("marks an archived Category", async ({ page }) => {
  await seedOpeningBalance(0, daysAgo(60));
  const educacao = await seedCategory("Teste Educação");
  await seedTransaction({ kind: "expense", amount: 1000, date: daysAgo(0), category_id: educacao });
  await archiveCategory(educacao);

  await goToSignedIn(page, "/transacoes");
  await expect(transaction(page, /Teste Educação \(arquivada\)/)).toBeVisible();
});

test("edits the other Partner's Transaction", async ({ page, browser }) => {
  await seedOpeningBalance(0, daysAgo(60));
  const id = await seedTransaction({
    kind: "expense",
    amount: 5000,
    date: daysAgo(0),
    category_id: await categoryId("Mercado"),
    description: "Pão",
    created_by: partnerIds.partnerB,
  });

  await goToSignedIn(page, "/transacoes");
  await transaction(page, /Pão/).click();
  await expect(page).toHaveURL(new RegExp(`/transacoes/${id}$`));
  const form = page.getByRole("form", { name: "Editar transação" });
  await expect(form.getByLabel("Valor")).toHaveValue("50,00");
  await typeAmount(form.getByLabel("Valor"), "5500");
  await form.getByRole("button", { name: "Salvar" }).click();

  await expect(page).toHaveURL(/\/transacoes(\?|$)/);
  await expect(transaction(page, /Pão/)).toContainText(/R\$\s55,00/);
  expect(await storedAmount(id)).toBe(5500);

  const brunoDevice = await browser.newContext();
  const bruno = await brunoDevice.newPage();
  await bruno.goto("/transacoes");
  await signIn(bruno, users.partnerB);
  await expect(transaction(bruno, /Pão/)).toContainText(/R\$\s55,00/);
  await brunoDevice.close();
});

test("asks before deleting, and keeps the Transaction when cancelled", async ({ page }) => {
  await seedOpeningBalance(0, daysAgo(60));
  const id = await seedTransaction({
    kind: "expense",
    amount: 5000,
    date: daysAgo(0),
    category_id: await categoryId("Mercado"),
    description: "Pão",
  });

  await goToSignedIn(page, `/transacoes/${id}`);
  await page.getByRole("button", { name: "Excluir" }).click();
  const confirm = page.getByRole("alertdialog");
  await expect(confirm).toContainText("Excluir esta transação?");
  await confirm.getByRole("button", { name: "Cancelar" }).click();
  await expect(confirm).toBeHidden();
  expect(await storedAmount(id)).toBe(5000);

  await page.getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page).toHaveURL(/\/transacoes(\?|$)/);
  await expect(transaction(page, /Pão/)).toHaveCount(0);
  expect(await storedAmount(id)).toBeNull();
  await expect(totals(page, currentPeriod()).getByLabel("Despesas")).toHaveText(brl("0,00"));
});
