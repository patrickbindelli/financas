import { expect, test } from "@playwright/test";

import { goToSignedIn } from "./helpers";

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

  await nav.getByRole("link", { name: "Categorias" }).click();
  await expect(page).toHaveURL(/\/categorias$/);
  await expect(page.getByRole("heading", { name: "Categorias" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Categorias" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  await nav.getByRole("link", { name: "Início" }).click();
  await expect(page).toHaveURL(/\/$/);

  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible();
});
