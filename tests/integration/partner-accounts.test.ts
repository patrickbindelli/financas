import { beforeEach, describe, expect, it } from "vitest";

import * as schema from "@/db/schema";
import { createPartner, setPartnerPassword } from "@/lib/auth/accounts";
import { createAuth } from "@/lib/auth/config";

import { db } from "./db";

const auth = createAuth(db, {
  secret: "a-test-secret-that-is-at-least-32-characters",
  baseURL: "http://localhost:3000",
});

/** Whether Better Auth signs `email` in with `password`. */
async function signsIn(email: string, password: string) {
  return auth.api.signInEmail({ body: { email, password } }).then(
    () => true,
    () => false,
  );
}

beforeEach(async () => {
  // Start with no accounts: the seed Partners have no passwords anyway.
  await db.delete(schema.user);
});

describe("creating a Partner", () => {
  it("lets them sign in as a Partner", async () => {
    const result = await createPartner(db, {
      email: "carla@financas.test",
      name: "Carla",
      password: "uma-senha-boa",
    });

    expect(result).toMatchObject({ ok: true });
    expect(await signsIn("carla@financas.test", "uma-senha-boa")).toBe(true);
    const partners = await db.select().from(schema.partners);
    expect(partners).toMatchObject([{ displayName: "Carla", avatarColor: "teal" }]);
  });

  it("refuses a third Partner, creating no account", async () => {
    for (const [email, name] of [
      ["ana@financas.test", "Ana"],
      ["bruno@financas.test", "Bruno"],
    ]) {
      await createPartner(db, { email, name, password: "uma-senha-boa" });
    }

    expect(
      await createPartner(db, { email: "carla@financas.test", name: "Carla", password: "uma-senha-boa" }),
    ).toEqual({ ok: false, error: "Já existem duas contas. Não é possível criar uma terceira." });
    expect(await db.select().from(schema.user)).toHaveLength(2);
    expect(await signsIn("carla@financas.test", "uma-senha-boa")).toBe(false);
  });
});

describe("setting a Partner's password", () => {
  beforeEach(async () => {
    await createPartner(db, { email: "ana@financas.test", name: "Ana", password: "senha-antiga" });
  });

  it("lets them sign in with the new one only, and ends every session", async () => {
    // Signed in on two devices.
    await signsIn("ana@financas.test", "senha-antiga");
    await signsIn("ana@financas.test", "senha-antiga");
    expect(await db.select().from(schema.session)).toHaveLength(2);

    expect(await setPartnerPassword(db, "ana@financas.test", "senha-nova")).toEqual({ ok: true });

    expect(await db.select().from(schema.session)).toEqual([]);
    expect(await signsIn("ana@financas.test", "senha-antiga")).toBe(false);
    expect(await signsIn("ana@financas.test", "senha-nova")).toBe(true);
  });

  it("reports an email with no account and changes nothing", async () => {
    await signsIn("ana@financas.test", "senha-antiga");

    expect(await setPartnerPassword(db, "ninguem@financas.test", "senha-nova")).toEqual({
      ok: false,
      error: "Nenhuma conta com o e-mail ninguem@financas.test.",
    });
    expect(await db.select().from(schema.session)).toHaveLength(1);
    expect(await signsIn("ana@financas.test", "senha-antiga")).toBe(true);
  });
});
