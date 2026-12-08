import { createClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { signIn, users } from "./helpers";
import { countMessagesTo, deleteMessagesTo, latestMessageTo } from "./mailpit";

const NEUTRAL =
  "Se existir uma conta com esse e-mail, enviamos um link para redefinir a senha.";
const ANA_ID = "00000000-0000-4000-8000-00000000000a";

test.describe("password recovery", () => {
  test.afterEach(async () => {
    // Put Ana's seed password back so other tests can sign in.
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      { auth: { persistSession: false } },
    );
    await admin.auth.admin.updateUserById(ANA_ID, {
      password: users.partnerA.password,
    });
  });

  test("a Partner resets a forgotten password through the emailed link", async ({
    page,
  }) => {
    await deleteMessagesTo(users.partnerA.email);
    await page.goto("/entrar");
    await page.getByRole("link", { name: "Esqueci minha senha" }).click();
    await expect(page).toHaveURL(/\/recuperar-senha$/);

    await page.getByLabel("E-mail").fill(users.partnerA.email);
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByText(NEUTRAL)).toBeVisible();

    const html = await latestMessageTo(users.partnerA.email);
    const link = /href="([^"]+)"/.exec(html)?.[1]?.replaceAll("&amp;", "&");
    expect(link).toBeTruthy();

    // Open the link in a fresh browser context, like a phone's mail app would.
    const mailApp = await page.context().browser()!.newContext();
    const mailPage = await mailApp.newPage();
    await mailPage.goto(link!);
    await expect(mailPage).toHaveURL(/\/redefinir-senha$/);

    await mailPage.getByLabel("Nova senha", { exact: true }).fill("nova-senha-123");
    await mailPage.getByLabel("Confirmar nova senha").fill("nova-senha-123");
    await mailPage.getByRole("button", { name: "Salvar senha" }).click();
    await expect(mailPage).toHaveURL(/\/$/);
    await mailApp.close();

    await page.goto("/entrar");
    await signIn(page, { email: users.partnerA.email, password: "nova-senha-123" });
    await expect(page).toHaveURL(/\/$/);
  });

  test("the emailed link works even when the reset was asked from another host name", async ({
    page,
    baseURL,
  }) => {
    // 127.0.0.1 isn't on Supabase's redirect allow-list, unlike localhost.
    const otherHost = baseURL!.replace("localhost", "127.0.0.1");
    await deleteMessagesTo(users.partnerA.email);
    await page.goto(`${otherHost}/recuperar-senha`);
    await page.getByLabel("E-mail").fill(users.partnerA.email);
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByText(NEUTRAL)).toBeVisible();

    const html = await latestMessageTo(users.partnerA.email);
    const link = /href="([^"]+)"/.exec(html)?.[1]?.replaceAll("&amp;", "&");

    const mailApp = await page.context().browser()!.newContext();
    const mailPage = await mailApp.newPage();
    await mailPage.goto(link!);
    await expect(mailPage).toHaveURL(/\/redefinir-senha$/);
    await mailApp.close();
  });

  test("an unknown email gets the same confirmation and no email is sent", async ({
    page,
  }) => {
    const unknown = "ninguem@financas.test";
    await deleteMessagesTo(unknown);
    await page.goto("/recuperar-senha");
    await page.getByLabel("E-mail").fill(unknown);
    await page.getByRole("button", { name: "Enviar link" }).click();
    await expect(page.getByText(NEUTRAL)).toBeVisible();
    expect(await countMessagesTo(unknown)).toBe(0);
  });
});
