import { beforeEach, describe, expect, it } from "vitest";

import * as schema from "@/db/schema";
import { createPartner } from "@/lib/auth/accounts";
import { createAuth } from "@/lib/auth/config";
import { signInThrottled } from "@/lib/auth/sign-in";
import { clearFailures, releaseAttempt, reserveAttempt } from "@/lib/auth/throttle";

import { db } from "./db";

const HOME = "203.0.113.7";

beforeEach(async () => {
  await db.delete(schema.signInAttempts);
});

/** `times` attempts from `ip` that the password check refused. */
async function fail(times: number, ip = HOME, at = new Date()) {
  for (let i = 0; i < times; i++) await reserveAttempt(db, ip, at);
}

const refused = async (ip = HOME, at = new Date()) => (await reserveAttempt(db, ip, at)) === null;

describe("sign-in throttling", () => {
  it("refuses the eleventh attempt after ten failures from one address", async () => {
    await fail(9);
    expect(await refused()).toBe(false);
    expect(await refused()).toBe(true);
  });

  it("doesn't refuse another address", async () => {
    await fail(10);
    expect(await refused("198.51.100.4")).toBe(false);
  });

  it("lets sign-in through again once the ten minutes pass", async () => {
    await fail(10, HOME, new Date("2026-12-10T12:00:00Z"));
    expect(await refused(HOME, new Date("2026-12-10T12:09:59Z"))).toBe(true);
    expect(await refused(HOME, new Date("2026-12-10T12:10:01Z"))).toBe(false);
  });

  it("forgets the failures once the address signs in", async () => {
    await fail(9);
    await clearFailures(db, HOME);
    await fail(9);
    expect(await refused()).toBe(false);
  });

  it("doesn't count an attempt that failed for another reason", async () => {
    await fail(9);
    const attempt = await reserveAttempt(db, HOME);
    await releaseAttempt(db, attempt!);
    expect(await refused()).toBe(false);
  });
});

describe("signing in through the throttle", () => {
  const auth = createAuth(db, {
    secret: "a-test-secret-that-is-at-least-32-characters",
    baseURL: "http://localhost:3000",
  });
  const from = (ip: string) => new Headers({ "x-forwarded-for": ip });

  beforeEach(async () => {
    await db.delete(schema.user);
    await createPartner(db, { email: "ana@financas.test", name: "Ana", password: "senha-certa" });
  });

  it("lets only ten of many simultaneous guesses reach the password check", async () => {
    const results = await Promise.all(
      Array.from({ length: 15 }, () =>
        signInThrottled(db, auth, { email: "ana@financas.test", password: "chute" }, from(HOME)),
      ),
    );

    const errors = results.map((result) => (result.ok ? "ok" : result.error));
    expect(errors.filter((e) => e === "E-mail ou senha incorretos")).toHaveLength(10);
    expect(
      errors.filter((e) => e === "Muitas tentativas. Aguarde alguns minutos e tente novamente."),
    ).toHaveLength(5);
  });
});

describe("signing in after failures", () => {
  const auth = createAuth(db, {
    secret: "a-test-secret-that-is-at-least-32-characters",
    baseURL: "http://localhost:3000",
  });
  const credentials = { email: "ana@financas.test", password: "senha-certa" };

  beforeEach(async () => {
    await db.delete(schema.user);
    await createPartner(db, { ...credentials, name: "Ana" });
  });

  it("signs in with the right password, and forgets the failures", async () => {
    await fail(9, "local");
    expect(await signInThrottled(db, auth, credentials, new Headers())).toEqual({ ok: true });
    expect(await db.select().from(schema.signInAttempts)).toEqual([]);
  });

  it("refuses even the right password while the address is refused", async () => {
    await fail(10, "local");
    expect(await signInThrottled(db, auth, credentials, new Headers())).toEqual({
      ok: false,
      error: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
    });
  });
});
