import { describe, expect, it } from "vitest";

import * as schema from "@/db/schema";
import { createAuth } from "@/lib/auth/config";

import { db } from "./db";

const auth = createAuth(db, {
  secret: "a-test-secret-that-is-at-least-32-characters",
  baseURL: "http://localhost:3000",
});

describe("only the two Partners have accounts", () => {
  it("refuses a sign-up sent straight to the auth library", async () => {
    const before = await db.select().from(schema.user);
    const email = `novo-${crypto.randomUUID()}@financas.test`;

    const refused = await auth.api
      .signUpEmail({ body: { email, password: "uma-senha-qualquer", name: "Novo" } })
      .then(
        () => false,
        () => true,
      );

    expect(refused).toBe(true);
    expect(await db.select().from(schema.user)).toEqual(before);
  });
});
