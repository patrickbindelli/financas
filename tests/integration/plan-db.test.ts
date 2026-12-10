import { eq, isNotNull, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { PartnerDb } from "@/db/partner";
import * as schema from "@/db/schema";
import { type CalendarDate, type Period, periodOf, shiftPeriod, today } from "@/lib/dates/dates";

import {
  asPartner,
  attempt,
  db,
  deleteTestCategories,
  partnerIds,
  resetLedger,
  TEST_PREFIX,
  withoutPlanWindow,
  type Who,
} from "./db";

const { plannedItems, transactions } = schema;

let moradia: string;
let mercado: string;

/** A date `n` days before today in São Paulo. */
function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const OPENING_DATE = daysAgo(120);

/** The Current Period, and `by` Periods away from it. */
const period = (by = 0): Period => shiftPeriod(periodOf(today()), by);

/** The 10th of a Period's month, which always falls in that Period. */
const tenth = (p: Period): CalendarDate => `${p.slice(0, 8)}10`;

/**
 * Runs a write acting for a Partner (Ana unless said), as a request would: the
 * first row it returns, or the database's refusal.
 */
async function write<T>(fn: (tx: PartnerDb) => Promise<T[]>, who: Who = "partnerA") {
  const { data, error } = await attempt(() => asPartner(who, fn));
  return { data: data?.[0], error };
}

async function categoryNamed(name: string) {
  const [row] = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(eq(schema.categories.name, name));
  return row.id;
}

beforeAll(async () => {
  moradia = await categoryNamed("Moradia");
  mercado = await categoryNamed("Mercado");
});
beforeEach(resetLedger);
afterAll(deleteTestCategories);

async function setOpeningBalance(date = OPENING_DATE) {
  await asPartner("partnerA", (tx) => tx.insert(schema.openingBalance).values({ amount: 100_000, date }));
}

async function reserve(name = "Caixinha", startingBalance = 1_000_000) {
  const [row] = await asPartner("partnerA", (tx) =>
    tx.insert(schema.reserves).values({ name, startingBalance }).returning({ id: schema.reserves.id }),
  );
  return row.id;
}

type ItemRow = Partial<typeof plannedItems.$inferInsert>;

const income = (fields: ItemRow = {}): ItemRow => ({
  kind: "income",
  name: "Salário Ana",
  amount: 600_000,
  period: period(),
  date: tenth(period()),
  earnerId: partnerIds.partnerA,
  ...fields,
});

const bill = (fields: ItemRow = {}): ItemRow => ({
  kind: "bill",
  name: "Aluguel",
  amount: 200_000,
  period: period(),
  date: tenth(period()),
  categoryId: moradia,
  ...fields,
});

const contribution = (reserveId: string, fields: ItemRow = {}): ItemRow => ({
  kind: "contribution",
  amount: 100_000,
  period: period(),
  date: tenth(period()),
  reserveId,
  ...fields,
});

function insertItem(row: ItemRow) {
  return write((tx) =>
    tx
      .insert(plannedItems)
      .values(row as typeof plannedItems.$inferInsert)
      .returning(),
  );
}

function updateItem(id: string, values: ItemRow, who?: Who) {
  return write(
    (tx) => tx.update(plannedItems).set(values).where(eq(plannedItems.id, id)).returning(),
    who,
  );
}

function deleteItem(id: string) {
  return write((tx) => tx.delete(plannedItems).where(eq(plannedItems.id, id)).returning());
}

/** Inserts a Planned item and returns its id, failing the test if it can't. */
async function item(row: ItemRow) {
  const { data, error } = await insertItem(row);
  if (error) throw new Error(error.message);
  return data!.id;
}

describe("Planned item shapes", () => {
  let caixinha: string;
  beforeEach(async () => {
    await setOpeningBalance();
    caixinha = await reserve();
  });

  it("accepts each kind with its fields", async () => {
    for (const row of [income(), bill(), contribution(caixinha)]) {
      const { error } = await insertItem(row);
      expect(error, row.kind).toBeNull();
    }
  });

  it.each([
    ["an income without a name", () => income({ name: null })],
    ["an income with a blank name", () => income({ name: "  " })],
    ["an income without an Earner", () => income({ earnerId: null })],
    ["an income with a Category", () => income({ categoryId: moradia })],
    ["a bill without a name", () => bill({ name: null })],
    ["a bill without a Category", () => bill({ categoryId: null })],
    ["a bill with an Earner", () => bill({ earnerId: partnerIds.partnerA })],
    ["a contribution without a Reserve", () => contribution(caixinha, { reserveId: null })],
    ["a contribution with a name", () => contribution(caixinha, { name: "Caixinha" })],
    ["a contribution with a Category", () => contribution(caixinha, { categoryId: moradia })],
    ["a zero amount", () => bill({ amount: 0 })],
    ["a negative amount", () => income({ amount: -100 })],
    ["a period that isn't a first day", () => bill({ period: tenth(period()) })],
  ])("refuses %s", async (_, row) => {
    const { error } = await insertItem(row());
    expect(error?.code).toBe("23514");
  });

  it("refuses a second contribution to the same Reserve in a Period", async () => {
    await item(contribution(caixinha));
    const { error } = await insertItem(contribution(caixinha, { amount: 5_000 }));
    expect(error?.code).toBe("23505");
  });

  it("accepts a contribution to the same Reserve in the next Period", async () => {
    await item(contribution(caixinha));
    const { error } = await insertItem(
      contribution(caixinha, { period: period(1), date: tenth(period(1)) }),
    );
    expect(error).toBeNull();
  });
});

describe("Planned items need an Opening balance", () => {
  it("refuses an item while there is no Opening balance", async () => {
    const { error } = await insertItem(bill());
    expect(error?.message).toMatch(/opening_balance_missing/);
  });
});

/** An item in an earlier Period, set up past the editable window. */
async function pastItem(row: ItemRow) {
  const [stored] = await withoutPlanWindow((tx) =>
    tx
      .insert(plannedItems)
      .values(row as typeof plannedItems.$inferInsert)
      .returning({ id: plannedItems.id }),
  );
  return stored.id;
}

describe("the editable window", () => {
  beforeEach(() => setOpeningBalance());

  it.each([
    ["the Current Period", 0],
    ["the next Period", 1],
  ])("lets Partners add, edit and delete items in %s", async (_, by) => {
    const id = await item(bill({ period: period(by), date: tenth(period(by)) }));
    const updated = await updateItem(id, { amount: 210_000 });
    expect(updated.error).toBeNull();
    const deleted = await attempt(() =>
      asPartner("partnerA", (tx) =>
        tx.delete(plannedItems).where(eq(plannedItems.id, id)).returning({ id: plannedItems.id }),
      ),
    );
    expect(deleted.error).toBeNull();
    expect(deleted.data).toHaveLength(1);
  });

  it.each([
    ["the Period before", -1],
    ["the Period after next", 2],
  ])("refuses adding an item to %s", async (_, by) => {
    const { error } = await insertItem(bill({ period: period(by), date: tenth(period(by)) }));
    expect(error?.message).toMatch(/plan_period_closed/);
  });

  describe("an item in a past Plan", () => {
    let id: string;
    beforeEach(async () => {
      id = await pastItem(bill({ period: period(-1), date: tenth(period(-1)) }));
    });

    it("can't be edited", async () => {
      const { error } = await updateItem(id, { amount: 1 });
      expect(error?.message).toMatch(/plan_period_closed/);
    });

    it("can't be deleted", async () => {
      const { error } = await deleteItem(id);
      expect(error?.message).toMatch(/plan_period_closed/);
    });
  });
});

describe("a Planned item's date", () => {
  beforeEach(() => setOpeningBalance());

  it.each([
    ["in the Period before", -1],
    ["in its Period", 0],
    ["in the Period after", 1],
  ])("may fall %s", async (_, by) => {
    const { error } = await insertItem(bill({ period: period(1), date: tenth(period(1 + by)) }));
    expect(error).toBeNull();
  });

  it.each([
    ["two Periods after", 2],
    ["two Periods before", -2],
  ])("can't fall %s", async (_, by) => {
    const { error } = await insertItem(bill({ period: period(1), date: tenth(period(1 + by)) }));
    expect(error?.message).toMatch(/plan_date_too_far/);
  });

  it("can't move too far on an update", async () => {
    const id = await item(bill());
    const { error } = await updateItem(id, { date: tenth(period(2)) });
    expect(error?.message).toMatch(/plan_date_too_far/);
  });
});

describe("fixed fields", () => {
  let id: string;
  beforeEach(async () => {
    await setOpeningBalance();
    id = await item(bill());
  });

  it.each([
    ["its Period", (): ItemRow => ({ period: period(1) })],
    [
      "its kind",
      (): ItemRow => ({ kind: "income", earnerId: partnerIds.partnerA, categoryId: null }),
    ],
  ])("refuses changing %s", async (_, fields) => {
    const { error } = await updateItem(id, fields());
    expect(error?.message).toMatch(/plan_item_fixed/);
  });

  it("refuses setting where it was copied from", async () => {
    const source = await pastItem(bill({ period: period(-1), date: tenth(period(-1)) }));
    const { error } = await updateItem(id, { copiedFrom: source });
    expect(error?.message).toMatch(/plan_item_fixed/);
  });
});

describe("archived Categories and Reserves", () => {
  let category: string;
  let viagem: string;
  beforeEach(async () => {
    await setOpeningBalance();
    const [row] = await asPartner("partnerA", (tx) =>
      tx
        .insert(schema.categories)
        .values({ name: `${TEST_PREFIX} Academia ${crypto.randomUUID()}`, kind: "fixed" })
        .returning({ id: schema.categories.id }),
    );
    category = row.id;
    viagem = await reserve("Viagem", 0);
  });

  const archive = async () => {
    const now = new Date().toISOString();
    await asPartner("partnerA", async (tx) => {
      await tx.update(schema.categories).set({ archivedAt: now }).where(eq(schema.categories.id, category));
      await tx.update(schema.reserves).set({ archivedAt: now }).where(eq(schema.reserves.id, viagem));
    });
  };

  it("refuses a bill in an archived Category", async () => {
    await archive();
    const { error } = await insertItem(bill({ categoryId: category }));
    expect(error?.message).toMatch(/category_archived/);
  });

  it("refuses a contribution to an archived Reserve", async () => {
    await archive();
    const { error } = await insertItem(contribution(viagem));
    expect(error?.message).toMatch(/reserve_archived/);
  });

  it("refuses changing an item to an archived Category or Reserve", async () => {
    const billId = await item(bill());
    const caixinha = await reserve();
    const contributionId = await item(contribution(caixinha));
    await archive();
    const toCategory = await updateItem(billId, { categoryId: category });
    expect(toCategory.error?.message).toMatch(/category_archived/);
    const toReserve = await updateItem(contributionId, { reserveId: viagem });
    expect(toReserve.error?.message).toMatch(/reserve_archived/);
  });

  it("keeps an archived Category or Reserve on an unrelated edit", async () => {
    const billId = await item(bill({ categoryId: category }));
    const contributionId = await item(contribution(viagem));
    await archive();
    for (const id of [billId, contributionId]) {
      const { error } = await updateItem(id, { amount: 1 });
      expect(error).toBeNull();
    }
  });
});

describe("copies", () => {
  let source: string;
  beforeEach(async () => {
    await setOpeningBalance();
    source = await item(bill());
  });

  const copyInto = (by: number, from = source) =>
    insertItem(bill({ period: period(by), date: tenth(period(by)), copiedFrom: from }));

  it("may come from the Period just before", async () => {
    const { error } = await copyInto(1);
    expect(error).toBeNull();
  });

  it("can't come from the same Period", async () => {
    const { error } = await copyInto(0);
    expect(error?.message).toMatch(/plan_copy_source/);
  });

  it("can't come from two Periods before", async () => {
    const older = await pastItem(bill({ period: period(-1), date: tenth(period(-1)) }));
    const { error } = await copyInto(1, older);
    expect(error?.message).toMatch(/plan_copy_source/);
  });

  it("are made once per source item", async () => {
    await copyInto(1);
    const { error } = await copyInto(1);
    expect(error?.code).toBe("23505");
  });

  it("free the source item again once deleted", async () => {
    const { data } = await copyInto(1);
    await deleteItem(data!.id);
    const { error } = await copyInto(1);
    expect(error).toBeNull();
  });

  it("become ordinary items when the source item is deleted", async () => {
    const { data } = await copyInto(1);
    const deleted = await deleteItem(source);
    expect(deleted.error).toBeNull();
    const [copy] = await db
      .select({ copiedFrom: plannedItems.copiedFrom })
      .from(plannedItems)
      .where(eq(plannedItems.id, data!.id));
    expect(copy?.copiedFrom).toBeNull();
  });
});

describe("access to Planned items", () => {
  let id: string;
  beforeEach(async () => {
    await setOpeningBalance();
    id = await item(bill());
  });

  it("lets the other Partner see and change them", async () => {
    const { error } = await updateItem(id, { amount: 1 }, "partnerB");
    expect(error).toBeNull();
  });
});

// Links ------------------------------------------------------------------------

type TransactionRow = Partial<typeof transactions.$inferInsert>;

const transaction = {
  income: (fields: TransactionRow = {}): TransactionRow => ({
    kind: "income",
    amount: 600_000,
    date: today(),
    earnerId: partnerIds.partnerB,
    ...fields,
  }),
  expense: (fields: TransactionRow = {}): TransactionRow => ({
    kind: "expense",
    amount: 210_000,
    date: today(),
    categoryId: moradia,
    ...fields,
  }),
  contribution: (reserveId: string, fields: TransactionRow = {}): TransactionRow => ({
    kind: "contribution",
    amount: 100_000,
    date: today(),
    reserveId,
    ...fields,
  }),
};

function record(row: TransactionRow) {
  return write((tx) =>
    tx
      .insert(transactions)
      .values({ period: sql`null`, createdBy: sql`null`, ...row } as typeof transactions.$inferInsert)
      .returning(),
  );
}

/** Records a Transaction and returns its id, failing the test if it can't. */
async function recorded(row: TransactionRow) {
  const { data, error } = await record(row);
  if (error) throw new Error(error.message);
  return data!.id;
}

function updateTransaction(id: string, values: TransactionRow) {
  return write((tx) => tx.update(transactions).set(values).where(eq(transactions.id, id)).returning());
}

function link(transactionId: string, itemId: string | null) {
  return updateTransaction(transactionId, { plannedItemId: itemId });
}

async function linkOf(transactionId: string) {
  const [row] = await db
    .select({ plannedItemId: transactions.plannedItemId })
    .from(transactions)
    .where(eq(transactions.id, transactionId));
  return row.plannedItemId;
}

describe("linking a Transaction to a Planned item", () => {
  let caixinha: string;
  let aluguel: string;
  let salario: string;
  let caixinhaItem: string;
  beforeEach(async () => {
    await setOpeningBalance();
    caixinha = await reserve();
    aluguel = await item(bill());
    salario = await item(income());
    caixinhaItem = await item(contribution(caixinha));
  });

  it("records a Transaction already linked to each kind", async () => {
    for (const [row, itemId] of [
      [transaction.expense(), aluguel],
      [transaction.income(), salario],
      [transaction.contribution(caixinha), caixinhaItem],
    ] as const) {
      const { data, error } = await record({ ...row, plannedItemId: itemId });
      expect(error, row.kind).toBeNull();
      expect(data?.plannedItemId).toBe(itemId);
    }
  });

  it("links a Transaction recorded before", async () => {
    const id = await recorded(transaction.expense());
    const { data, error } = await link(id, aluguel);
    expect(error).toBeNull();
    expect(data?.plannedItemId).toBe(aluguel);
  });

  it("accepts a different Category, Earner, date and amount", async () => {
    const bill = await recorded(
      transaction.expense({ amount: 1, categoryId: mercado, date: daysAgo(1) }),
    );
    expect((await link(bill, aluguel)).error).toBeNull();
    const earned = await recorded(transaction.income({ earnerId: partnerIds.partnerB }));
    expect((await link(earned, salario)).error).toBeNull();
  });

  it.each([
    ["an Income to a bill", () => transaction.income(), () => aluguel],
    ["an Expense to an income", () => transaction.expense(), () => salario],
    ["a Contribution to a bill", () => transaction.contribution(caixinha), () => aluguel],
    ["an Expense to a contribution", () => transaction.expense(), () => caixinhaItem],
    ["a refund to a bill", () => transaction.expense({ amount: -5_000 }), () => aluguel],
    [
      "a Withdrawal to a contribution",
      (): TransactionRow => ({ ...transaction.contribution(caixinha), kind: "withdrawal" }),
      () => caixinhaItem,
    ],
  ])("refuses linking %s", async (_, row, itemId) => {
    const recordedLinked = await record({ ...row(), plannedItemId: itemId() });
    expect(recordedLinked.error?.message).toMatch(/plan_link_mismatch/);
    const id = await recorded(row());
    const { error } = await link(id, itemId());
    expect(error?.message).toMatch(/plan_link_mismatch/);
  });

  it("refuses a Contribution to another Reserve", async () => {
    const investimentos = await reserve("Investimentos");
    const id = await recorded(transaction.contribution(investimentos));
    const { error } = await link(id, caixinhaItem);
    expect(error?.message).toMatch(/plan_link_mismatch/);
  });

  it("refuses a Transaction of another Period", async () => {
    const id = await recorded(transaction.expense({ period: period(-1) }));
    const { error } = await link(id, aluguel);
    expect(error?.message).toMatch(/plan_link_mismatch/);
  });

  it("refuses a second Transaction for the same item", async () => {
    await recorded({ ...transaction.expense(), plannedItemId: aluguel });
    const { error } = await record({ ...transaction.expense(), plannedItemId: aluguel });
    expect(error?.code).toBe("23505");
  });

  it("refuses moving a link to a second item", async () => {
    const internet = await item(bill({ name: "Internet" }));
    const id = await recorded({ ...transaction.expense(), plannedItemId: aluguel });
    const { error } = await link(id, internet);
    expect(error?.message).toMatch(/plan_link_taken/);
    expect(await linkOf(id)).toBe(aluguel);
  });

  it("refuses a new link in a past Plan", async () => {
    const past = await pastItem(bill({ period: period(-1), date: tenth(period(-1)) }));
    const id = await recorded(transaction.expense({ date: tenth(period(-1)) }));
    const { error } = await link(id, past);
    expect(error?.message).toMatch(/plan_period_closed/);
  });
});

describe("a link ending", () => {
  let caixinha: string;
  let investimentos: string;
  let aluguel: string;
  let salario: string;
  let caixinhaItem: string;
  beforeEach(async () => {
    await setOpeningBalance();
    caixinha = await reserve();
    aluguel = await item(bill());
    salario = await item(income());
    caixinhaItem = await item(contribution(caixinha));
    investimentos = await reserve("Investimentos");
  });

  async function linkedItems() {
    const rows = await db
      .select({ plannedItemId: transactions.plannedItemId })
      .from(transactions)
      .where(isNotNull(transactions.plannedItemId));
    return rows.map((row) => row.plannedItemId);
  }

  it("ends when the Transaction is deleted", async () => {
    const id = await recorded({ ...transaction.expense(), plannedItemId: aluguel });
    await write((tx) => tx.delete(transactions).where(eq(transactions.id, id)).returning());
    expect(await linkedItems()).toEqual([]);
  });

  it.each([
    ["moved to another Period", "income", (): TransactionRow => ({ period: period(-1) })],
    [
      "changed into an Expense",
      "income",
      (): TransactionRow => ({ kind: "expense", earnerId: null, categoryId: moradia }),
    ],
    ["made a refund", "expense", (): TransactionRow => ({ amount: -5_000 })],
    ["moved to another Reserve", "contribution", (): TransactionRow => ({ reserveId: investimentos })],
  ] as const)("ends when the Transaction is %s, saving the change", async (_, kind, change) => {
    const row = {
      income: () => ({ ...transaction.income(), plannedItemId: salario }),
      expense: () => ({ ...transaction.expense(), plannedItemId: aluguel }),
      contribution: () => ({ ...transaction.contribution(caixinha), plannedItemId: caixinhaItem }),
    }[kind]();
    const id = await recorded(row);
    const { data, error } = await updateTransaction(id, change());
    expect(error).toBeNull();
    expect(data?.plannedItemId).toBeNull();
  });

  it("stays through a change that still qualifies", async () => {
    const id = await recorded({ ...transaction.expense(), plannedItemId: aluguel });
    const { data } = await updateTransaction(id, {
      amount: 220_000,
      categoryId: mercado,
      date: daysAgo(1),
    });
    expect(data?.plannedItemId).toBe(aluguel);
  });

  it("ends when the Partner unlinks, keeping the Transaction", async () => {
    const id = await recorded({ ...transaction.expense(), plannedItemId: aluguel });
    const { data, error } = await link(id, null);
    expect(error).toBeNull();
    expect(data?.plannedItemId).toBeNull();
  });

  it("keeps the Transaction when the item is deleted", async () => {
    const id = await recorded({ ...transaction.expense(), plannedItemId: aluguel });
    const deleted = await deleteItem(aluguel);
    expect(deleted.error).toBeNull();
    expect(await linkOf(id)).toBeNull();
  });

  it("keeps a linked item editable", async () => {
    await recorded({ ...transaction.expense(), plannedItemId: aluguel });
    const { error } = await updateItem(aluguel, {
      amount: 210_000,
      date: tenth(period(1)),
      categoryId: mercado,
    });
    expect(error).toBeNull();
  });

  it("refuses moving a linked contribution to another Reserve", async () => {
    await recorded({ ...transaction.contribution(caixinha), plannedItemId: caixinhaItem });
    const { error } = await updateItem(caixinhaItem, { reserveId: investimentos });
    expect(error?.message).toMatch(/plan_link_mismatch/);
  });

  it("lets a pending contribution move to another Reserve", async () => {
    const { error } = await updateItem(caixinhaItem, { reserveId: investimentos });
    expect(error).toBeNull();
  });
});
