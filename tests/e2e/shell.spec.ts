import { expect, test } from "@playwright/test";

import { daysAgo, goToSignedIn, resetLedger, seedOpeningBalance } from "./helpers";

test("the main navigation reaches each page and offers sign-out", async ({
  page,
}, testInfo) => {
  await goToSignedIn(page, "/");

  // One visible navigation: a sidebar on desktop, a bottom bar on mobile.
  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(nav).toBeVisible();
  const box = await nav.boundingBox();
  const viewport = page.viewportSize()!;
  if (testInfo.project.name === "mobile") {
    expect(box!.y + box!.height).toBeCloseTo(viewport.height, -1);
    expect(box!.width).toBeCloseTo(viewport.width, -1);
  } else {
    expect(box!.x).toBe(0);
    expect(box!.height).toBeGreaterThan(viewport.height / 2);
  }

  await nav.getByRole("link", { name: "Plano" }).click();
  await expect(page).toHaveURL(/\/plano$/);

  if (testInfo.project.name === "mobile") {
    // Reservas and Categorias sit in the "Mais" sheet, which closes on the way.
    await nav.getByRole("button", { name: "Mais" }).click();
    const sheet = page.getByRole("dialog", { name: "Mais" });
    await sheet.getByRole("link", { name: "Categorias" }).click();
    await expect(sheet).toBeHidden();
  } else {
    await nav.getByRole("link", { name: "Categorias" }).click();
  }
  await expect(page).toHaveURL(/\/categorias$/);
  await expect(page.getByRole("heading", { name: "Categorias" })).toBeVisible();
  const current =
    testInfo.project.name === "mobile"
      ? nav.getByRole("button", { name: "Mais" })
      : nav.getByRole("link", { name: "Categorias" });
  await expect(current).toHaveAttribute("aria-current", "page");

  await nav.getByRole("link", { name: "Início" }).click();
  await expect(page).toHaveURL(/\/$/);

  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible();
});

test("Adicionar opens quick-add on phones and the entry row on desktop", async ({
  page,
}, testInfo) => {
  await resetLedger();
  await seedOpeningBalance(0, daysAgo(30));
  await goToSignedIn(page, "/categorias");
  const nav = page.getByRole("navigation", { name: "Principal" });
  await nav.getByRole("link", { name: "Adicionar" }).click();

  if (testInfo.project.name === "mobile") {
    await expect(page).toHaveURL(/\/adicionar$/);
    await expect(page.getByRole("form", { name: "Nova transação" }).getByLabel("Valor")).toBeFocused();
  } else {
    await expect(page).toHaveURL(/\/transacoes$/);
    const entry = page
      .getByRole("region", { name: "Lançamentos" })
      .getByRole("form", { name: "Nova transação" });
    await expect(entry.getByLabel("Valor")).toBeFocused();
  }
  await resetLedger();
});
