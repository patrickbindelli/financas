import { expect, type Locator, type Page, test } from "@playwright/test";

import { deleteTestCategories, goToSignedIn, signIn, users } from "./helpers";

test.afterEach(deleteTestCategories);

const section = (page: Page, name: string) =>
  page.getByRole("region", { name });
/** The list item for a Category, within the whole page or one section. */
const row = (scope: Page | Locator, name: string) =>
  scope.getByRole("listitem", { name, exact: true });

async function createCategory(
  page: Page,
  name: string,
  kind: "Fixa" | "Variável",
  look?: { color: string; icon: string },
) {
  await page.getByRole("button", { name: "Nova categoria" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nome").fill(name);
  await dialog.getByLabel(kind, { exact: true }).check();
  if (look) {
    await dialog.getByRole("radio", { name: look.color, exact: true }).check();
    await dialog.getByRole("radio", { name: look.icon, exact: true }).check();
  }
  await dialog.getByRole("button", { name: "Salvar" }).click();
}

/** Opens a Category's "⋯" menu and returns the item asked for. */
async function menuItem(page: Page, category: string, item: string) {
  await row(page, category).getByRole("button", { name: "Mais ações" }).click();
  return page.getByRole("menuitem", { name: item });
}

async function editCategory(page: Page, current: string) {
  await row(page, current).getByRole("button", { name: "Editar" }).click();
  return page.getByRole("dialog");
}

test.beforeEach(async ({ page }) => {
  await goToSignedIn(page, "/categorias");
});

test("lists the active Categories with their Kind", async ({ page }) => {
  await expect(row(section(page, "Ativas"), "Moradia")).toContainText("Fixa");
  await expect(row(section(page, "Ativas"), "Mercado")).toContainText("Variável");
});

test("creates a Category with a colour and an icon", async ({ page }) => {
  await createCategory(page, "Teste Pets", "Variável", { color: "Laranja", icon: "Pata" });
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(row(section(page, "Ativas"), "Teste Pets")).toContainText("Variável");

  const dialog = await editCategory(page, "Teste Pets");
  await expect(dialog.getByRole("radio", { name: "Laranja", exact: true })).toBeChecked();
  await expect(dialog.getByRole("radio", { name: "Pata", exact: true })).toBeChecked();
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

  await expect(row(section(page, "Ativas"), "Teste Lazer e viagens")).toContainText("Fixa");
});

test("archives and restores a Category", async ({ page }) => {
  await createCategory(page, "Teste Educação", "Fixa");
  await (await menuItem(page, "Teste Educação", "Arquivar")).click();
  await expect(row(section(page, "Arquivadas"), "Teste Educação")).toBeVisible();
  await expect(row(section(page, "Ativas"), "Teste Educação")).toHaveCount(0);

  await (await menuItem(page, "Teste Educação", "Restaurar")).click();
  await expect(row(section(page, "Ativas"), "Teste Educação")).toContainText("Fixa");
});

test("protects the Card bill Category", async ({ page }) => {
  await expect(await menuItem(page, "Cartão de crédito", "Arquivar")).toBeDisabled();
  await page.keyboard.press("Escape");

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
  await expect(row(section(bruno, "Ativas"), "Teste Compartilhada")).toBeVisible();
  await brunoDevice.close();
});
