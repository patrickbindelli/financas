import { expect, type Page, test } from "@playwright/test";

import { formatPeriod, periodOf, shiftPeriod } from "@/lib/dates/dates";

import {
  brl,
  categoryId,
  daysAgo,
  goToSignedIn,
  resetLedger,
  seedOpeningBalance,
  seedTransaction,
  typeAmount,
} from "./helpers";

test.beforeEach(async () => {
  await resetLedger();
  await seedOpeningBalance(100_000, daysAgo(60));
});
test.afterAll(resetLedger);

const quickAdd = (page: Page) => page.getByRole("form", { name: "Nova transação" });

async function homeExpenses(page: Page) {
  await page.goto("/");
  return page.getByRole("region", { name: /\d{4}$/ }).getByLabel("Despesas");
}

test("opens on the amount", async ({ page }) => {
  await goToSignedIn(page, "/adicionar");
  await expect(quickAdd(page).getByLabel("Valor")).toBeFocused();
  await expect(quickAdd(page).getByRole("radio", { name: "Despesa" })).toBeChecked();
  await expect(quickAdd(page).getByLabel("Data")).toHaveValue(daysAgo(0));
});

test("records an Expense in few steps", async ({ page }) => {
  await goToSignedIn(page, "/adicionar");
  const form = quickAdd(page);
  await typeAmount(form.getByLabel("Valor"), "4590");
  await form.getByLabel("Categoria").selectOption("Mercado");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Transação salva")).toBeVisible();

  await expect(await homeExpenses(page)).toHaveText(brl("45,90"));
});

test("offers the most used Category first", async ({ page }) => {
  const lazer = await categoryId("Lazer");
  for (let i = 0; i < 2; i++) {
    await seedTransaction({ kind: "expense", amount: 100, date: daysAgo(1), category_id: lazer });
  }
  await goToSignedIn(page, "/adicionar");
  const options = quickAdd(page).getByLabel("Categoria").getByRole("option");
  await expect(options.nth(1)).toHaveText("Lazer");
});

test("presets the Earner to the signed-in Partner", async ({ page }) => {
  await goToSignedIn(page, "/adicionar");
  const form = quickAdd(page);
  await form.getByRole("radio", { name: "Receita" }).check();
  const earner = form.getByLabel("Quem recebeu");
  await expect(earner.locator("option:checked")).toHaveText("Ana");
  await earner.selectOption("Bruno");
  await expect(earner.locator("option:checked")).toHaveText("Bruno");
  await expect(form.getByLabel("Categoria")).toHaveCount(0);
});

test("saves a refund as a negative Expense", async ({ page }) => {
  await goToSignedIn(page, "/adicionar");
  const form = quickAdd(page);
  await typeAmount(form.getByLabel("Valor"), "20000");
  await form.getByLabel("Estorno").check();
  await form.getByLabel("Categoria").selectOption("Lazer");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Transação salva")).toBeVisible();

  await expect(await homeExpenses(page)).toHaveText(brl("-200,00"));
});

test("explains what to fix, in pt-BR", async ({ page }) => {
  await goToSignedIn(page, "/adicionar");
  const form = quickAdd(page);
  await typeAmount(form.getByLabel("Valor"), "1000");
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByText("Escolha uma categoria.")).toBeVisible();

  await form.getByLabel("Categoria").selectOption("Mercado");
  await form.getByLabel("Data").fill(daysAgo(-1));
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByText("A data não pode ser depois de hoje.")).toBeVisible();
  await expect(form.getByLabel("Valor")).toHaveValue("10,00");
});

test("clears after saving, and Desfazer removes the Transaction", async ({ page }) => {
  await goToSignedIn(page, "/adicionar");
  const form = quickAdd(page);
  await typeAmount(form.getByLabel("Valor"), "4590");
  await form.getByLabel("Categoria").selectOption("Mercado");
  await form.getByLabel("Descrição").fill("Feira");
  await form.getByRole("button", { name: "Salvar" }).click();

  await expect(form.getByLabel("Valor")).toHaveValue("");
  await expect(form.getByLabel("Valor")).toBeFocused();
  await expect(form.getByLabel("Descrição")).toHaveValue("");

  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(page.getByText("Transação removida")).toBeVisible();
  await expect(await homeExpenses(page)).toHaveText(brl("0,00"));
});

test("offers only the date's Period and the two next to it", async ({ page }) => {
  await goToSignedIn(page, "/adicionar");
  const form = quickAdd(page);
  // Far enough from the Opening balance (60 days ago) that the Period before
  // this date's is still offered.
  const date = daysAgo(20);
  await form.getByLabel("Data").fill(date);

  const period = periodOf(date);
  const select = form.getByLabel("Período");
  await expect(select.getByRole("option")).toHaveText(
    [-1, 0, 1].map((by) => formatPeriod(shiftPeriod(period, by))),
  );
  await expect(select.locator("option:checked")).toHaveText(formatPeriod(period));
});

test("opens in a dialog from the home page on desktop", async ({ page }, testInfo) => {
  await goToSignedIn(page, "/");
  await page.getByRole("main").getByRole("link", { name: "Adicionar" }).click();

  if (testInfo.project.name === "desktop") {
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("form", { name: "Nova transação" })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await typeAmount(dialog.getByLabel("Valor"), "1200");
    await dialog.getByLabel("Categoria").selectOption("Mercado");
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Transação salva")).toBeVisible();
    // Ready for another one; closing shows the updated totals.
    await expect(dialog.getByLabel("Valor")).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("region", { name: /\d{4}$/ }).getByLabel("Despesas"),
    ).toHaveText(brl("12,00"));
  } else {
    await expect(page).toHaveURL(/\/adicionar$/);
    await expect(quickAdd(page)).toBeVisible();
  }
});

test("keeps what was typed when saving without a connection", async ({ page, context }) => {
  await goToSignedIn(page, "/adicionar");
  const form = quickAdd(page);
  await typeAmount(form.getByLabel("Valor"), "4590");
  await form.getByLabel("Categoria").selectOption("Mercado");
  await form.getByLabel("Descrição").fill("Feira");

  await context.setOffline(true);
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(form.getByText(/sem conexão/i)).toBeVisible();
  await expect(form.getByLabel("Valor")).toHaveValue("45,90");
  await expect(form.getByLabel("Categoria").locator("option:checked")).toHaveText("Mercado");
  await expect(form.getByLabel("Descrição")).toHaveValue("Feira");

  await context.setOffline(false);
  await form.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Transação salva")).toBeVisible();
});
