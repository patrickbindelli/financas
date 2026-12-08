import { expect, type Locator, type Page, test } from "@playwright/test";

import { deleteTestCategories, goToSignedIn, signIn, users } from "./helpers";

test.afterEach(deleteTestCategories);

const section = (page: Page, name: string) =>
  page.getByRole("region", { name });
/** The table row for a Category, within the whole page or one section. */
const row = (scope: Page | Locator, name: string) => {
  // A `has` locator is matched inside each row, so it must start from the page.
  const page = "page" in scope ? scope.page() : scope;
  return scope
    .getByRole("row")
    .filter({ has: page.getByRole("cell", { name, exact: true }) });
};

async function createCategory(page: Page, name: string, kind: "Fixa" | "Variável") {
  await page.getByRole("button", { name: "Nova categoria" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel(kind, { exact: true }).check();
  await dialog.getByRole("button", { name: "Salvar" }).click();
}

async function editCategory(page: Page, current: string) {
  await row(page, current).getByRole("button", { name: "Editar" }).click();
  return page.getByRole("dialog");
}

test.beforeEach(async ({ page }) => {
  await goToSignedIn(page, "/categorias");
});

test("lists the active Categories grouped by Kind", async ({ page }) => {
  await expect(row(section(page, "Fixas"), "Moradia")).toBeVisible();
  await expect(row(section(page, "Variáveis"), "Mercado")).toBeVisible();
});

test("creates a Category", async ({ page }) => {
  await createCategory(page, "Teste Pets", "Variável");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(row(section(page, "Variáveis"), "Teste Pets")).toBeVisible();
});

test("refuses a name already in use", async ({ page }) => {
  await createCategory(page, " mercado ", "Variável");
  await expect(
    page.getByRole("dialog").getByText("Já existe uma categoria ativa com esse nome."),
  ).toBeVisible();
});

test("renames a Category and changes its Kind", async ({ page }) => {
  await createCategory(page, "Teste Lazer", "Variável");
  await expect(row(page, "Teste Lazer")).toBeVisible();

  const dialog = await editCategory(page, "Teste Lazer");
  await dialog.getByLabel("Nome").fill("Teste Lazer e viagens");
  await dialog.getByLabel("Fixa", { exact: true }).check();
  await dialog.getByRole("button", { name: "Salvar" }).click();

  await expect(
    row(section(page, "Fixas"), "Teste Lazer e viagens"),
  ).toBeVisible();
});

test("archives and restores a Category", async ({ page }) => {
  await createCategory(page, "Teste Educação", "Fixa");
  await row(page, "Teste Educação").getByRole("button", { name: "Arquivar" }).click();
  await expect(
    row(section(page, "Arquivadas"), "Teste Educação"),
  ).toBeVisible();
  await expect(row(section(page, "Fixas"), "Teste Educação")).toHaveCount(0);

  await row(page, "Teste Educação").getByRole("button", { name: "Restaurar" }).click();
  await expect(row(section(page, "Fixas"), "Teste Educação")).toBeVisible();
});

test("protects the Card bill Category", async ({ page }) => {
  const card = row(page, "Cartão de crédito");
  await expect(card.getByRole("button", { name: "Arquivar" })).toBeDisabled();

  const dialog = await editCategory(page, "Cartão de crédito");
  await expect(dialog.getByLabel("Fixa", { exact: true })).toBeDisabled();
  await expect(dialog.getByLabel("Variável", { exact: true })).toBeChecked();
});

test("both Partners see the same Categories", async ({ page, browser }) => {
  // Ana (signed in by beforeEach) creates a Category…
  await createCategory(page, "Teste Compartilhada", "Fixa");
  await expect(row(page, "Teste Compartilhada")).toBeVisible();

  // …and Bruno, on his own device, sees it.
  const brunoDevice = await browser.newContext();
  const bruno = await brunoDevice.newPage();
  await bruno.goto("/categorias");
  await signIn(bruno, users.partnerB);
  await expect(row(section(bruno, "Fixas"), "Teste Compartilhada")).toBeVisible();
  await brunoDevice.close();
});
