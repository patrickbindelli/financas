import { expect, type Page, test } from "@playwright/test";

import { currentPeriod, formatPeriod } from "@/lib/dates/dates";

import {
  brl,
  categoryId,
  daysAgo,
  goToSignedIn,
  partnerIds,
  resetLedger,
  seedOpeningBalance,
  seedTransaction,
  typeAmount,
} from "./helpers";

test.beforeEach(resetLedger);
test.afterAll(resetLedger);

const openingBalanceForm = (page: Page) =>
  page.getByRole("form", { name: "Saldo inicial" });

const expectedBalance = (page: Page) =>
  page.getByRole("region", { name: "Saldo esperado" });

const periodSummary = (page: Page) =>
  page.getByRole("region", { name: formatPeriod(currentPeriod()) });

test("asks for the Opening balance before anything else", async ({ page }) => {
  await goToSignedIn(page, "/");
  await expect(openingBalanceForm(page)).toBeVisible();
  await expect(expectedBalance(page)).toHaveCount(0);

  await page.goto("/adicionar");
  await expect(openingBalanceForm(page)).toBeVisible();
  await expect(page.getByRole("form", { name: "Nova transação" })).toHaveCount(0);
});

test("shows the summary once the Opening balance is set", async ({ page }) => {
  await goToSignedIn(page, "/");
  const form = openingBalanceForm(page);
  await typeAmount(form.getByLabel("Valor"), "100000");
  await form.getByLabel("Data").fill(daysAgo(10));
  await form.getByRole("button", { name: "Salvar" }).click();

  await expect(expectedBalance(page).getByLabel("Saldo esperado", { exact: true })).toHaveText(brl("1.000,00"));
  // The hint is behind ⓘ, not on the page.
  await expect(page.getByText("Compare com o saldo do banco")).toHaveCount(0);
  await expectedBalance(page).getByRole("button", { name: "Sobre o saldo esperado" }).click();
  const hint = page.getByRole("dialog");
  await expect(hint).toContainText("Compare com o saldo do banco");
  await expect(hint).toContainText(/saldo inicial de R\$\s1\.000,00/);
  await page.keyboard.press("Escape");

  const period = periodSummary(page);
  await expect(period.getByLabel("Receitas")).toHaveText(brl("0,00"));
  await expect(period.getByLabel("Despesas")).toHaveText(brl("0,00"));
  await expect(period.getByLabel("Sobra", { exact: true })).toHaveText(brl("0,00"));

  // "Adicionar" is in the navigation only.
  await expect(
    page.getByRole("main").getByRole("link", { name: "Adicionar" })
      .or(page.getByRole("main").getByRole("button", { name: "Adicionar" })),
  ).toHaveCount(0);
});

test("takes a negative Opening balance", async ({ page }) => {
  await goToSignedIn(page, "/");
  const form = openingBalanceForm(page);
  await typeAmount(form.getByLabel("Valor"), "25000");
  await form.getByLabel("Saldo negativo").check();
  await form.getByRole("button", { name: "Salvar" }).click();

  await expect(expectedBalance(page).getByLabel("Saldo esperado", { exact: true })).toHaveText(brl("-250,00"));
});

test("rejects an Opening balance in the future", async ({ page }) => {
  await goToSignedIn(page, "/");
  const form = openingBalanceForm(page);
  await typeAmount(form.getByLabel("Valor"), "1000");
  await form.getByLabel("Data").fill(daysAgo(-1));
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByText("A data não pode ser depois de hoje.")).toBeVisible();
});

test("counts the Current Period's Transactions", async ({ page }) => {
  await seedOpeningBalance(100_000, daysAgo(60));
  const today = daysAgo(0);
  await seedTransaction({ kind: "income", amount: 800_000, date: today, earner_id: partnerIds.partnerB });
  await seedTransaction({
    kind: "expense",
    amount: 650_000,
    date: today,
    category_id: await categoryId("Mercado"),
  });

  await goToSignedIn(page, "/");
  await expect(expectedBalance(page).getByLabel("Saldo esperado", { exact: true })).toHaveText(brl("2.500,00"));
  const period = periodSummary(page);
  await expect(period.getByLabel("Receitas")).toHaveText(brl("8.000,00"));
  await expect(period.getByLabel("Despesas")).toHaveText(brl("6.500,00"));
  await expect(period.getByLabel("Sobra", { exact: true })).toHaveText(brl("1.500,00"));
  await expect(period.getByRole("listitem", { name: "Mercado" })).toContainText(/R\$\s6\.500,00/);

  const latest = page.getByRole("region", { name: "Últimas transações" });
  await expect(latest).toContainText("Receita de Bruno");
  await latest.getByRole("link", { name: "Ver em Transações" }).click();
  await expect(page).toHaveURL(/\/transacoes$/);
});

test("changes the Opening balance later", async ({ page }) => {
  await seedOpeningBalance(100_000, daysAgo(60));
  await goToSignedIn(page, "/");
  await page.getByRole("button", { name: "Sobre o saldo esperado" }).click();
  await page.getByRole("button", { name: "Alterar saldo inicial" }).click();
  const form = page.getByRole("dialog").getByRole("form", { name: "Saldo inicial" });
  await expect(form.getByLabel("Valor")).toHaveValue("1.000,00");
  await typeAmount(form.getByLabel("Valor"), "120000");
  await form.getByRole("button", { name: "Salvar" }).click();

  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(expectedBalance(page).getByLabel("Saldo esperado", { exact: true })).toHaveText(brl("1.200,00"));
});
