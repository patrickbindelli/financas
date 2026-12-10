import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import * as schema from "@/db/schema";

import { asPartner, attempt, db, deleteTestCategories, resetLedger, TEST_PREFIX } from "./db";

let categoryId: string;
let reserveId: string;

beforeEach(async () => {
  await resetLedger();
  await db.insert(schema.openingBalance).values({ id: true, amount: 100_000, date: "2026-01-01" });
  [{ id: categoryId }] = await db
    .insert(schema.categories)
    .values({ name: `${TEST_PREFIX} Apagar`, kind: "fixed" })
    .returning({ id: schema.categories.id });
  [{ id: reserveId }] = await db
    .insert(schema.reserves)
    .values({ name: `${TEST_PREFIX} Apagar` })
    .returning({ id: schema.reserves.id });
});
afterEach(deleteTestCategories);

describe("what a Partner can archive is never deleted", () => {
  it.each([
    ["a Category", () => schema.categories, () => eq(schema.categories.id, categoryId)],
    ["a Reserve", () => schema.reserves, () => eq(schema.reserves.id, reserveId)],
    ["the Opening balance", () => schema.openingBalance, () => eq(schema.openingBalance.id, true)],
  ] as const)("refuses to delete %s for a Partner", async (_what, table, where) => {
    const { error } = await attempt(() =>
      asPartner("partnerA", (tx) => tx.delete(table()).where(where())),
    );
    expect(error).toMatchObject({ code: "42501", message: "delete_refused" });
  });

  it("lets the database owner, acting for nobody, clean up", async () => {
    await db.delete(schema.categories).where(eq(schema.categories.id, categoryId));
    await db.delete(schema.reserves).where(eq(schema.reserves.id, reserveId));
    await db.delete(schema.openingBalance);
    expect(await db.select().from(schema.openingBalance)).toEqual([]);
  });
});
