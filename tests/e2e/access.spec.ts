import { expect, test } from "@playwright/test";

import { goToSignedIn, signIn } from "./helpers";

test("a signed-out visit is sent to sign-in, then back to the page asked for", async ({
  page,
}) => {
  await page.goto("/categorias");
  await expect(page).toHaveURL(/\/entrar\?next=%2Fcategorias$/);

  await signIn(page);

  await expect(page).toHaveURL(/\/categorias$/);
});

test.describe("signing in", () => {
  test("correct credentials land on the home page", async ({ page }) => {
    await page.goto("/entrar");
    await signIn(page);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Início" })).toBeVisible();
  });

  test("offers no way to create an account", async ({ page }) => {
    await page.goto("/entrar");
    await expect(page.getByText(/criar conta|cadastr/i)).toHaveCount(0);
  });

  for (const [name, credentials] of [
    ["an unknown email", { email: "ninguem@financas.test", password: "senha-de-teste" }],
    ["a wrong password", { email: "ana@financas.test", password: "senha-errada" }],
  ] as const) {
    test(`${name} gets the same generic error`, async ({ page }) => {
      await page.goto("/entrar");
      await signIn(page, credentials);
      await expect(page.getByText("E-mail ou senha incorretos")).toBeVisible();
      await expect(page).toHaveURL(/\/entrar/);
    });
  }

  test("ignores a next= link that points to another site", async ({ page }) => {
    await page.goto("/entrar?next=//example.com/phish");
    await signIn(page);
    await expect(page).toHaveURL("http://localhost:3100/");
  });
});

test("signing out ends the session and protects pages again", async ({ page }) => {
  await goToSignedIn(page, "/categorias");

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/categorias");
  await expect(page).toHaveURL(/\/entrar\?next=/);
});

test("a session survives closing and reopening the browser", async ({
  page,
  browser,
}) => {
  await goToSignedIn(page, "/");
  const saved = await page.context().storageState();
  await page.context().close();

  // A new context with the same cookies is what reopening the app looks like.
  const reopened = await browser.newContext({ storageState: saved });
  const next = await reopened.newPage();
  await next.goto("/categorias");
  await expect(next).toHaveURL(/\/categorias$/);
  await reopened.close();
});

test("session cookies outlive the browser session", async ({ page }) => {
  await goToSignedIn(page, "/");
  const cookies = await page.context().cookies();
  const auth = cookies.filter((c) => c.name.startsWith("better-auth."));
  expect(auth.length).toBeGreaterThan(0);
  // expires = -1 would be a session cookie, dropped when the browser closes.
  for (const cookie of auth) {
    expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 30 * 24 * 3600);
  }
});
