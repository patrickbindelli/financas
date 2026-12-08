import { expect, type Page, test } from "@playwright/test";

import { goToSignedIn } from "./helpers";

const html = (page: Page) => page.locator("html");
const dark = /\bdark\b/;

async function chooseTheme(page: Page, option: "Claro" | "Escuro" | "Sistema") {
  await page.getByRole("button", { name: "Tema" }).click();
  await page.getByRole("menuitemradio", { name: option }).click();
  // Choosing closes the menu; an open menu blocks taps elsewhere on phones.
  await expect(page.getByRole("menu", { name: "Tema" })).toBeHidden();
}

async function expectChecked(page: Page, option: "Claro" | "Escuro" | "Sistema") {
  await page.getByRole("button", { name: "Tema" }).click();
  await expect(page.getByRole("menuitemradio", { name: option })).toBeChecked();
  await page.keyboard.press("Escape");
}

test.describe("on a device that prefers dark", () => {
  test.use({ colorScheme: "dark" });

  test("the theme follows the device when none is chosen", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    await page.goto("/entrar");

    await expect(html(page)).toHaveClass(dark);
    // Opening the menu needs hydrated handlers, so hydration warnings, if
    // any, have been logged by the time this returns.
    await expectChecked(page, "Sistema");
    expect(errors).toEqual([]);
  });
});

test.describe("on a device that prefers light", () => {
  test.use({ colorScheme: "light" });

  test("a chosen theme applies at once and survives a reload", async ({ page }) => {
    await page.goto("/entrar");
    await expect(html(page)).not.toHaveClass(dark);

    await chooseTheme(page, "Escuro");
    await expect(html(page)).toHaveClass(dark);
    await expectChecked(page, "Escuro");

    await page.reload();
    await expect(html(page)).toHaveClass(dark);
    await expectChecked(page, "Escuro");

    await chooseTheme(page, "Sistema");
    await expect(html(page)).not.toHaveClass(dark);
  });

  test("a signed-in Partner can choose a theme, and it outlasts signing out", async ({
    page,
  }) => {
    await goToSignedIn(page, "/");

    // One visible control: in the sidebar on desktop, in the header on phones.
    await expect(page.getByRole("button", { name: "Tema" })).toBeVisible();
    await chooseTheme(page, "Escuro");
    await expect(html(page)).toHaveClass(dark);

    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/entrar/);
    await expect(html(page)).toHaveClass(dark);
  });
});

test("the browser bar takes the background colour of each device setting", async ({
  page,
}) => {
  await page.goto("/entrar");

  await expect(
    page.locator('meta[name="theme-color"][media="(prefers-color-scheme: light)"]'),
  ).toHaveAttribute("content", "#ffffff");
  await expect(
    page.locator('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]'),
  ).toHaveAttribute("content", "#0a0a0a");
});
