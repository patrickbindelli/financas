import { eq, sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import * as schema from "@/db/schema";
import { periodOf, shiftPeriod, today } from "@/lib/dates/dates";

import { asPartner, attempt, db, partnerIds, resetLedger, withoutPlanWindow } from "./db";

let mercado: string;

beforeAll(async () => {
  const [row] = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(eq(schema.categories.name, "Mercado"));
  mercado = row.id;
});

beforeEach(async () => {
  await resetLedger();
  await db.insert(schema.openingBalance).values({ amount: 0, date: "2020-01-01" });
});

/** An Expense in Mercado, a Variable Category, claiming Ana recorded it. */
const expenseClaimingAna = () => ({
  kind: "expense" as const,
  amount: 1000,
  date: today(),
  period: sql`null`,
  categoryId: mercado,
  createdBy: partnerIds.partnerA,
});

describe("the acting Partner", () => {
  it("is the Recorder, whatever created_by says", async () => {
    const [stored] = await asPartner("partnerB", (tx) =>
      tx.insert(schema.transactions).values(expenseClaimingAna()).returning(),
    );
    expect(stored.createdBy).toBe(partnerIds.partnerB);
  });

  it("is the default Spender of an Expense in a Variable Category", async () => {
    const [stored] = await asPartner("partnerB", (tx) =>
      tx.insert(schema.transactions).values(expenseClaimingAna()).returning(),
    );
    expect(stored.spenderId).toBe(partnerIds.partnerB);
  });

  it("is not carried into the next transaction on the same connection", async () => {
    await asPartner("partnerA", async () => {});
    const [row] = await db.transaction((tx) =>
      tx.execute<{ partner: string | null }>(sql`select public.acting_partner() as partner`),
    ).then((result) => result.rows);
    expect(row.partner).toBeNull();
  });
});

describe("the Plan's editable window", () => {
  const pastItem = () => ({
    period: shiftPeriod(periodOf(today()), -2),
    kind: "income" as const,
    name: "Salário",
    amount: 1000,
    date: shiftPeriod(periodOf(today()), -2),
    earnerId: partnerIds.partnerA,
  });

  it("refuses a Planned item in a past Period", async () => {
    const { error } = await attempt(() =>
      asPartner("partnerA", (tx) => tx.insert(schema.plannedItems).values(pastItem())),
    );
    expect(error?.message).toBe("plan_period_closed");
  });

  it("doesn't apply where app.skip_plan_window is set", async () => {
    const { error } = await attempt(() =>
      withoutPlanWindow((tx) => tx.insert(schema.plannedItems).values(pastItem())),
    );
    expect(error).toBeNull();
  });
});
