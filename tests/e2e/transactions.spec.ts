import { expect, type Page, test } from "@playwright/test";

import { currentPeriod, formatDate, formatPeriod, shiftPeriod } from "@/lib/dates/dates";

import {
  archiveCategory,
  brl,
  categoryId,
  chooseCategory,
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

/** A listed Transaction: a link on phones, an editable row on desktop. */
const transaction = (page: Page, name: RegExp | string) =>
  page
    .getByRole("region", { name: "Lançamentos" })
    .getByRole("listitem")
    .filter({ hasText: name });

const filters = (page: Page) => page.getByRole("search", { name: "Filtrar" });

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
  const names = await transaction(page, /Primeira|Segunda/).allTextContents();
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

test("filters by Category, Partner and text without changing the totals", async ({ page }) => {
  await seedOpeningBalance(0, daysAgo(60));
  const date = daysAgo(0);
  await seedTransaction({ kind: "expense", amount: 1000, date, category_id: await categoryId("Mercado"), description: "Feira", spender_id: partnerIds.partnerA });
  await seedTransaction({ kind: "expense", amount: 2000, date, category_id: await categoryId("Farmácia"), description: "Farmácia São João", spender_id: partnerIds.partnerB });
  await seedTransaction({ kind: "expense", amount: 500, date, category_id: await categoryId("Moradia"), description: "Aluguel" });
  await seedTransaction({ kind: "income", amount: 3000, date, earner_id: partnerIds.partnerA });
  await seedTransaction({ kind: "income", amount: 4000, date, earner_id: partnerIds.partnerB });

  await goToSignedIn(page, "/transacoes");
  const summary = totals(page, currentPeriod());
  await expect(summary.getByLabel("Despesas")).toHaveText(brl("35,00"));

  await filters(page).getByLabel("Categoria", { exact: true }).selectOption("Mercado");
  await expect(transaction(page, /Feira/)).toBeVisible();
  await expect(transaction(page, /Farmácia São João|Receita/)).toHaveCount(0);
  await expect(summary.getByLabel("Despesas")).toHaveText(brl("35,00"));
  await expect(page).toHaveURL(/categoria=/);

  // Kept on reload.
  await page.reload();
  await expect(filters(page).getByLabel("Categoria", { exact: true }).locator("option:checked")).toHaveText("Mercado");
  await expect(transaction(page, /Farmácia São João/)).toHaveCount(0);

  // Right after the reload, React may not have hydrated the select yet.
  await expect(async () => {
    await filters(page).getByLabel("Categoria", { exact: true }).selectOption("Todas");
    await expect(page).not.toHaveURL(/categoria=/, { timeout: 1000 });
  }).toPass();
  await filters(page).getByLabel("Buscar").fill("farmacia");
  await expect(transaction(page, /Farmácia São João/)).toBeVisible();
  await expect(transaction(page, /Feira/)).toHaveCount(0);

  // Bruno: his Income, his Expense and the couple's, not Ana's.
  await filters(page).getByLabel("Buscar").fill("");
  await filters(page).getByLabel("Quem", { exact: true }).selectOption("Bruno");
  await expect(transaction(page, /Receita de Bruno/)).toBeVisible();
  await expect(transaction(page, /Farmácia São João/)).toBeVisible();
  await expect(transaction(page, /Aluguel/)).toBeVisible();
  await expect(transaction(page, /Receita de Ana|Feira/)).toHaveCount(0);
  await expect(summary.getByLabel("Receitas")).toHaveText(brl("70,00"));
});

test("shows spending by Category and each day's Expenses", async ({ page }) => {
  await seedOpeningBalance(0, daysAgo(60));
  const date = daysAgo(0);
  const names = ["Mercado", "Farmácia", "Lazer", "Transporte", "Moradia", "Saúde", "Outros"];
  for (const [index, name] of names.entries()) {
    await seedTransaction({ kind: "expense", amount: (names.length - index) * 1000, date, category_id: await categoryId(name) });
  }
  await seedTransaction({ kind: "expense", amount: -500, date, category_id: await categoryId("Lazer") });
  await seedTransaction({ kind: "income", amount: 9000, date, earner_id: partnerIds.partnerA });

  await goToSignedIn(page, "/transacoes");
  const spending = page.getByRole("list", { name: "Gastos por categoria" });
  await expect(spending.getByRole("listitem")).toHaveCount(5);
  await expect(spending.getByRole("listitem").first()).toHaveAccessibleName("Mercado");
  await page.getByRole("button", { name: /Ver todas/ }).click();
  await expect(spending.getByRole("listitem")).toHaveCount(7);

  // 70 + 60 + 50 + 40 + 30 + 20 + 10, less a 5,00 refund; the Income doesn't count.
  await expect(page.getByRole("main").getByText("Despesas do dia")).toHaveCount(1);
  await expect(page.getByRole("main").getByText(/Despesas do dia/).locator("..")).toHaveText(/R\$\s275,00/);
  await expect(transaction(page, /Estorno/)).toContainText(/\+\sR\$\s5,00/);
});

test("marks an archived Category", async ({ page }) => {
  await seedOpeningBalance(0, daysAgo(60));
  const educacao = await seedCategory("Teste Educação");
  await seedTransaction({ kind: "expense", amount: 1000, date: daysAgo(0), category_id: educacao });
  await archiveCategory(educacao);

  await goToSignedIn(page, "/transacoes");
  await expect(transaction(page, /Teste Educação \(arquivada\)/)).toBeVisible();
});

test("edits the other Partner's Transaction", async ({ page, browser }, testInfo) => {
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
  if (testInfo.project.name === "desktop") {
    // In place: Enter saves.
    const form = page.getByRole("form", { name: "Editar transação" });
    await expect(form.getByLabel("Valor")).toHaveValue("50,00");
    await typeAmount(form.getByLabel("Valor"), "5500");
    await form.getByLabel("Valor").press("Enter");
    await expect(form).toBeHidden();
  } else {
    await expect(page).toHaveURL(new RegExp(`/transacoes/${id}$`));
    const form = page.getByRole("form", { name: "Editar transação" });
    await expect(page.getByText("Lançado por Bruno")).toBeVisible();
    await expect(form.getByLabel("Valor")).toHaveValue("50,00");
    await typeAmount(form.getByLabel("Valor"), "5500");
    await form.getByRole("button", { name: "Salvar" }).click();
    await expect(page).toHaveURL(/\/transacoes(\?|$)/);
  }

  await expect(transaction(page, /Pão/)).toContainText(/R\$\s55,00/);
  expect(await storedAmount(id)).toBe(5500);

  const brunoDevice = await browser.newContext();
  const bruno = await brunoDevice.newPage();
  await bruno.goto("/transacoes");
  await signIn(bruno, users.partnerB);
  await expect(transaction(bruno, /Pão/)).toContainText(/R\$\s55,00/);
  await brunoDevice.close();
});

test("discards an edit in place with Escape", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Phones edit on their own page");
  await seedOpeningBalance(0, daysAgo(60));
  const id = await seedTransaction({
    kind: "expense",
    amount: 5000,
    date: daysAgo(0),
    category_id: await categoryId("Mercado"),
    description: "Pão",
  });

  await goToSignedIn(page, "/transacoes");
  await transaction(page, /Pão/).click();
  const form = page.getByRole("form", { name: "Editar transação" });
  await form.getByLabel("Descrição").fill("Pão francês");
  await form.getByLabel("Descrição").press("Escape");
  await expect(form).toBeHidden();
  await expect(transaction(page, /Pão/)).not.toContainText("francês");
  expect(await storedAmount(id)).toBe(5000);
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

test.describe("the desktop entry row", () => {
  test.skip(({ isMobile }) => isMobile, "Phones use quick-add");

  const entry = (page: Page) =>
    page.getByRole("region", { name: "Lançamentos" }).getByRole("form", { name: "Nova transação" });

  test("catches up on a week from the keyboard", async ({ page }) => {
    await seedOpeningBalance(0, daysAgo(60));
    const date = inCurrentPeriod(2);
    await goToSignedIn(page, "/transacoes?novo=1");
    const row = entry(page);
    await expect(row.getByLabel("Valor")).toBeFocused();
    await expect(page).not.toHaveURL(/novo=/);

    await page.keyboard.type("4590");
    await row.getByLabel("Data").fill(date);
    await chooseCategory(row, "Mercado");
    await row.getByLabel("Data").press("Enter");
    await expect(page.getByText("Transação salva")).toBeVisible();
    await expect(row.getByLabel("Valor")).toBeFocused();
    await expect(row.getByLabel("Valor")).toHaveValue("");
    await expect(row.getByLabel("Data")).toHaveValue(date);

    await page.keyboard.type("1200");
    await chooseCategory(row, "Farmácia");
    await row.getByLabel("Valor").press("Enter");
    await expect(transaction(page, /Farmácia/)).toBeVisible();
    await expect(transaction(page, /Mercado/)).toBeVisible();
    await expect(dateHeadings(page)).toHaveText([formatDate(date)]);
  });

  test("keeps what was typed and points at the Category when it's missing", async ({ page }) => {
    await seedOpeningBalance(0, daysAgo(60));
    await goToSignedIn(page, "/transacoes");
    const row = entry(page);
    await typeAmount(row.getByLabel("Valor"), "1000");
    await row.getByLabel("Descrição").fill("Algo");
    await row.getByLabel("Valor").press("Enter");
    await expect(row.getByText("Escolha uma categoria.")).toBeVisible();
    await expect(row.getByLabel("Valor")).toHaveValue("10,00");
    await expect(row.getByLabel("Descrição")).toHaveValue("Algo");
    expect(await page.getByRole("region", { name: "Lançamentos" }).getByRole("listitem").count()).toBe(0);
  });

  test("records a refund with the − key", async ({ page }) => {
    await seedOpeningBalance(0, daysAgo(60));
    await goToSignedIn(page, "/transacoes");
    const row = entry(page);
    await row.getByLabel("Valor").click();
    await page.keyboard.type("-5200");
    await chooseCategory(row, "Lazer");
    await row.getByLabel("Valor").press("Enter");
    await expect(transaction(page, /Lazer/)).toContainText(/Estorno/);
    await expect(transaction(page, /Lazer/)).toContainText(/\+\sR\$\s52,00/);
    await expect(totals(page, currentPeriod()).getByLabel("Despesas")).toHaveText(brl("-52,00"));
  });
});
