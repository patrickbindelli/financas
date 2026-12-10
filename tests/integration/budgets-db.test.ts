import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { PartnerDb } from "@/db/partner";
import * as schema from "@/db/schema";
import { type CalendarDate, type Period, periodOf, shiftPeriod, today } from "@/lib/dates/dates";

import {
  asPartner,
  attempt,
  db,
  deleteTestCategories,
  resetLedger,
  TEST_PREFIX,
  type Who,
  withoutPlanWindow,
} from "./db";

const { budgets, categories } = schema;

/** A date `n` days before today in São Paulo. */
function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

/** The Current Period, and `by` Periods away from it. */
const period = (by = 0): Period => shiftPeriod(periodOf(today()), by);

/** Runs a write acting for a Partner (Ana unless said): its first row, or the refusal. */
async function write<T>(fn: (tx: PartnerDb) => Promise<T[]>, who: Who = "partnerA") {
  const { data, error } = await attempt(() => asPartner(who, fn));
  return { data: data?.[0], error };
}

async function categoryNamed(name: string) {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.name, name));
  return row.id;
}

/** A Category of its own for a test, so changing it touches no other test. */
async function newCategory(kind: "fixed" | "variable" = "variable") {
  const [row] = await asPartner("partnerA", (tx) =>
    tx
      .insert(categories)
      .values({ name: `${TEST_PREFIX} ${crypto.randomUUID()}`, kind })
      .returning({ id: categories.id }),
  );
  return row.id;
}

let mercado: string;

beforeAll(async () => {
  mercado = await categoryNamed("Mercado");
});
beforeEach(resetLedger);
afterAll(deleteTestCategories);

async function setOpeningBalance() {
  await asPartner("partnerA", (tx) =>
    tx.insert(schema.openingBalance).values({ amount: 100_000, date: daysAgo(120) }),
  );
}

type BudgetRow = Partial<typeof budgets.$inferInsert>;

const budget = (fields: BudgetRow = {}): BudgetRow => ({
  period: period(),
  categoryId: mercado,
  amount: 80_000,
  ...fields,
});

function insertBudget(row: BudgetRow) {
  return write((tx) =>
    tx
      .insert(budgets)
      .values(row as typeof budgets.$inferInsert)
      .returning(),
  );
}

function updateBudget(id: string, values: BudgetRow, who?: Who) {
  return write((tx) => tx.update(budgets).set(values).where(eq(budgets.id, id)).returning(), who);
}

function deleteBudget(id: string) {
  return write((tx) => tx.delete(budgets).where(eq(budgets.id, id)).returning());
}

/** Inserts a Budget and returns its id, failing the test if it can't. */
async function addBudget(row: BudgetRow) {
  const { data, error } = await insertBudget(row);
  if (error) throw new Error(error.message);
  return data!.id;
}

async function archive(categoryId: string) {
  await asPartner("partnerA", (tx) =>
    tx
      .update(categories)
      .set({ archivedAt: new Date().toISOString() })
      .where(eq(categories.id, categoryId)),
  );
}

describe("a Budget's shape", () => {
  beforeEach(setOpeningBalance);

  it("is stored for a Variable Category with a positive amount", async () => {
    const { data, error } = await insertBudget(budget());
    expect(error).toBeNull();
    expect(data).toMatchObject({ period: period(), categoryId: mercado, amount: 80_000 });
  });
});

describe("a Budget's Category", () => {
  beforeEach(setOpeningBalance);

  it("can't be Fixed", async () => {
    const { error } = await insertBudget(budget({ categoryId: await categoryNamed("Moradia") }));
    expect(error?.message).toMatch(/budget_category_fixed/);
  });

  it("can't be the Card bill's", async () => {
    const { error } = await insertBudget(
      budget({ categoryId: await categoryNamed("Cartão de crédito") }),
    );
    expect(error?.message).toMatch(/budget_category_card_bill/);
  });

  it("can't be archived", async () => {
    const feira = await newCategory();
    await archive(feira);
    const { error } = await insertBudget(budget({ categoryId: feira }));
    expect(error?.message).toMatch(/category_archived/);
  });

  it("may change to another Variable Category", async () => {
    const id = await addBudget(budget());
    const feira = await newCategory();
    const { error } = await updateBudget(id, { categoryId: feira });
    expect(error).toBeNull();
  });

  it.each([
    ["a Fixed one", async () => categoryNamed("Moradia"), /budget_category_fixed/],
    ["the Card bill's", async () => categoryNamed("Cartão de crédito"), /budget_category_card_bill/],
    [
      "an archived one",
      async () => {
        const id = await newCategory();
        await archive(id);
        return id;
      },
      /category_archived/,
    ],
  ])("can't change to %s", async (_, category, refusal) => {
    const id = await addBudget(budget());
    const { error } = await updateBudget(id, { categoryId: await category() });
    expect(error?.message).toMatch(refusal);
  });
});

describe("a Budget's amount and uniqueness", () => {
  beforeEach(setOpeningBalance);

  it("refuses a zero amount", async () => {
    const { error } = await insertBudget(budget({ amount: 0 }));
    expect(error?.code).toBe("23514");
  });

  it("refuses a second Budget for the same Category in a Period", async () => {
    await addBudget(budget());
    const { error } = await insertBudget(budget({ amount: 5_000 }));
    expect(error?.code).toBe("23505");
  });

  it("allows a Budget for the same Category in the next Period", async () => {
    await addBudget(budget());
    const { error } = await insertBudget(budget({ period: period(1) }));
    expect(error).toBeNull();
  });
});

describe("Budgets need an Opening balance", () => {
  it("refuses a Budget while there is no Opening balance", async () => {
    const { error } = await insertBudget(budget());
    expect(error?.message).toMatch(/opening_balance_missing/);
  });
});

/** A Budget in an earlier Period, set up past the editable window. */
async function pastBudget(row: BudgetRow) {
  const [stored] = await withoutPlanWindow((tx) =>
    tx
      .insert(budgets)
      .values(row as typeof budgets.$inferInsert)
      .returning({ id: budgets.id }),
  );
  return stored.id;
}

describe("the editable window", () => {
  beforeEach(setOpeningBalance);

  it.each([
    ["the Current Period", 0],
    ["the next Period", 1],
  ])("lets Partners add, edit and delete Budgets in %s", async (_, by) => {
    const id = await addBudget(budget({ period: period(by) }));
    expect((await updateBudget(id, { amount: 90_000 })).error).toBeNull();
    const deleted = await deleteBudget(id);
    expect(deleted.error).toBeNull();
    expect(deleted.data?.id).toBe(id);
  });

  it.each([
    ["the Period before", -1],
    ["the Period after next", 2],
  ])("refuses adding a Budget to %s", async (_, by) => {
    const { error } = await insertBudget(budget({ period: period(by) }));
    expect(error?.message).toMatch(/plan_period_closed/);
  });

  describe("a Budget in a past Plan", () => {
    let id: string;
    beforeEach(async () => {
      id = await pastBudget(budget({ period: period(-1) }));
    });

    it("can't be edited", async () => {
      const { error } = await updateBudget(id, { amount: 1 });
      expect(error?.message).toMatch(/plan_period_closed/);
    });

    it("can't be deleted", async () => {
      const { error } = await deleteBudget(id);
      expect(error?.message).toMatch(/plan_period_closed/);
    });
  });
});

describe("fixed fields", () => {
  let id: string;
  beforeEach(async () => {
    await setOpeningBalance();
    id = await addBudget(budget());
  });

  it("refuses changing its Period", async () => {
    const { error } = await updateBudget(id, { period: period(1) });
    expect(error?.message).toMatch(/plan_item_fixed/);
  });

  it("refuses setting where it was copied from", async () => {
    const source = await pastBudget(budget({ period: period(-1) }));
    const { error } = await updateBudget(id, { copiedFrom: source });
    expect(error?.message).toMatch(/plan_item_fixed/);
  });
});

describe("copies", () => {
  let source: string;
  beforeEach(async () => {
    await setOpeningBalance();
    source = await addBudget(budget());
  });

  const copyInto = (by: number, from = source) =>
    insertBudget(budget({ period: period(by), copiedFrom: from }));

  it("may come from the Period just before", async () => {
    const { error } = await copyInto(1);
    expect(error).toBeNull();
  });

  it("can't come from the same Period", async () => {
    const other = await addBudget(budget({ categoryId: await newCategory() }));
    const { error } = await copyInto(0, other);
    expect(error?.message).toMatch(/plan_copy_source/);
  });

  it("can't come from two Periods before", async () => {
    const older = await pastBudget(budget({ period: period(-1) }));
    const { error } = await copyInto(1, older);
    expect(error?.message).toMatch(/plan_copy_source/);
  });

  it("are made once per source Budget", async () => {
    await copyInto(1);
    const { error } = await insertBudget(
      budget({ period: period(1), categoryId: await newCategory(), copiedFrom: source }),
    );
    expect(error?.code).toBe("23505");
    expect(error?.message).toMatch(/budgets_copied_from_key/);
  });

  it("become ordinary Budgets when the source is deleted", async () => {
    const { data } = await copyInto(1);
    expect((await deleteBudget(source)).error).toBeNull();
    const [copy] = await db
      .select({ copiedFrom: budgets.copiedFrom })
      .from(budgets)
      .where(eq(budgets.id, data!.id));
    expect(copy?.copiedFrom).toBeNull();
  });
});

describe("a Category changed after its Budget was made", () => {
  beforeEach(setOpeningBalance);

  it.each([
    ["archived", (id: string) => archive(id)],
    [
      "made Fixed",
      (id: string) =>
        asPartner("partnerA", (tx) =>
          tx.update(categories).set({ kind: "fixed" }).where(eq(categories.id, id)),
        ),
    ],
  ])("stays on the Budget through an unrelated edit when %s", async (_, change) => {
    const category = await newCategory();
    const id = await pastBudget(budget({ period: period(-1), categoryId: category }));
    await change(category);
    // Past the window, so only the Category rule could refuse it.
    const edited = await attempt(() =>
      withoutPlanWindow((tx) => tx.update(budgets).set({ amount: 1 }).where(eq(budgets.id, id))),
    );
    expect(edited.error).toBeNull();
  });
});

describe("a budgeted Category stays Variable and active", () => {
  let feira: string;
  beforeEach(async () => {
    await setOpeningBalance();
    feira = await newCategory();
  });

  const changeCategory = (values: Partial<typeof categories.$inferInsert>) =>
    write((tx) => tx.update(categories).set(values).where(eq(categories.id, feira)).returning());

  it.each([
    ["the Current Period", 0],
    ["the next Period", 1],
  ])("refuses making it Fixed with a Budget in %s", async (_, by) => {
    await addBudget(budget({ period: period(by), categoryId: feira }));
    const { error } = await changeCategory({ kind: "fixed" });
    expect(error?.message).toMatch(/category_budgeted/);
  });

  it.each([
    ["the Current Period", 0],
    ["the next Period", 1],
  ])("refuses archiving it with a Budget in %s", async (_, by) => {
    await addBudget(budget({ period: period(by), categoryId: feira }));
    const { error } = await changeCategory({ archivedAt: new Date().toISOString() });
    expect(error?.message).toMatch(/category_budgeted/);
  });

  it.each([
    ["made Fixed", { kind: "fixed" as const }],
    ["archived", { archivedAt: new Date().toISOString() }],
  ])("may be %s with only a past Budget", async (_, values) => {
    const id = await pastBudget(budget({ period: period(-1), categoryId: feira }));
    const { error } = await changeCategory(values);
    expect(error).toBeNull();
    const [kept] = await db.select().from(budgets).where(eq(budgets.id, id));
    expect(kept?.categoryId).toBe(feira);
  });

  it("may still be renamed and recoloured with a current Budget", async () => {
    await addBudget(budget({ categoryId: feira }));
    const { error } = await changeCategory({
      name: `${TEST_PREFIX} Feira ${crypto.randomUUID()}`,
      color: "green",
    });
    expect(error).toBeNull();
  });
});
