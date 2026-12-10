import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { type CalendarDate, type Period, periodOf, shiftPeriod, today } from "@/lib/dates/dates";

import {
  adminClient,
  anonymousClient,
  deleteTestCategories,
  partnerIds,
  resetLedger,
  signedInClient,
  TEST_PREFIX,
} from "./clients";

let partner: SupabaseClient;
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

beforeAll(async () => {
  partner = await signedInClient("partnerA");
  const { data } = await partner.from("categories").select("id").eq("name", "Moradia").single();
  moradia = data!.id;
  const other = await partner.from("categories").select("id").eq("name", "Mercado").single();
  mercado = other.data!.id;
});
beforeEach(resetLedger);
afterAll(deleteTestCategories);

async function setOpeningBalance(date = OPENING_DATE) {
  const { error } = await partner.from("opening_balance").insert({ amount: 100_000, date });
  if (error) throw new Error(error.message);
}

async function reserve(name = "Caixinha", startingBalance = 1_000_000) {
  const { data, error } = await partner
    .from("reserves")
    .insert({ name, starting_balance: startingBalance })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data.id as string;
}

const income = (fields: Record<string, unknown> = {}) => ({
  kind: "income",
  name: "Salário Ana",
  amount: 600_000,
  period: period(),
  date: tenth(period()),
  earner_id: partnerIds.partnerA,
  ...fields,
});

const bill = (fields: Record<string, unknown> = {}) => ({
  kind: "bill",
  name: "Aluguel",
  amount: 200_000,
  period: period(),
  date: tenth(period()),
  category_id: moradia,
  ...fields,
});

const contribution = (reserveId: string, fields: Record<string, unknown> = {}) => ({
  kind: "contribution",
  amount: 100_000,
  period: period(),
  date: tenth(period()),
  reserve_id: reserveId,
  ...fields,
});

function insertItem(row: Record<string, unknown>, client = partner) {
  return client.from("planned_items").insert(row).select("id").single();
}

/** Inserts a Planned item and returns its id, failing the test if it can't. */
async function item(row: Record<string, unknown>, client = partner) {
  const { data, error } = await insertItem(row, client);
  if (error) throw new Error(error.message);
  return data.id as string;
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
    ["an income without an Earner", () => income({ earner_id: null })],
    ["an income with a Category", () => income({ category_id: moradia })],
    ["a bill without a name", () => bill({ name: null })],
    ["a bill without a Category", () => bill({ category_id: null })],
    ["a bill with an Earner", () => bill({ earner_id: partnerIds.partnerA })],
    ["a contribution without a Reserve", () => contribution(caixinha, { reserve_id: null })],
    ["a contribution with a name", () => contribution(caixinha, { name: "Caixinha" })],
    ["a contribution with a Category", () => contribution(caixinha, { category_id: moradia })],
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
function pastItem(row: Record<string, unknown>) {
  return item(row, adminClient());
}

describe("the editable window", () => {
  beforeEach(() => setOpeningBalance());

  it.each([
    ["the Current Period", 0],
    ["the next Period", 1],
  ])("lets Partners add, edit and delete items in %s", async (_, by) => {
    const id = await item(bill({ period: period(by), date: tenth(period(by)) }));
    const updated = await partner.from("planned_items").update({ amount: 210_000 }).eq("id", id);
    expect(updated.error).toBeNull();
    const deleted = await partner.from("planned_items").delete().eq("id", id).select("id");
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
      const { error } = await partner.from("planned_items").update({ amount: 1 }).eq("id", id);
      expect(error?.message).toMatch(/plan_period_closed/);
    });

    it("can't be deleted", async () => {
      const { error } = await partner.from("planned_items").delete().eq("id", id);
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
    const { error } = await partner
      .from("planned_items")
      .update({ date: tenth(period(2)) })
      .eq("id", id);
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
    ["its Period", () => ({ period: period(1) })],
    ["its kind", () => ({ kind: "income", earner_id: partnerIds.partnerA, category_id: null })],
  ])("refuses changing %s", async (_, fields) => {
    const { error } = await partner.from("planned_items").update(fields()).eq("id", id);
    expect(error?.message).toMatch(/plan_item_fixed/);
  });

  it("refuses setting where it was copied from", async () => {
    const source = await pastItem(bill({ period: period(-1), date: tenth(period(-1)) }));
    const { error } = await partner
      .from("planned_items")
      .update({ copied_from: source })
      .eq("id", id);
    expect(error?.message).toMatch(/plan_item_fixed/);
  });
});

describe("archived Categories and Reserves", () => {
  let category: string;
  let viagem: string;
  beforeEach(async () => {
    await setOpeningBalance();
    const { data } = await partner
      .from("categories")
      .insert({ name: `${TEST_PREFIX} Academia ${crypto.randomUUID()}`, kind: "fixed" })
      .select("id")
      .single();
    category = data!.id;
    viagem = await reserve("Viagem", 0);
  });

  const archive = async () => {
    const now = new Date().toISOString();
    await partner.from("categories").update({ archived_at: now }).eq("id", category);
    await partner.from("reserves").update({ archived_at: now }).eq("id", viagem);
  };

  it("refuses a bill in an archived Category", async () => {
    await archive();
    const { error } = await insertItem(bill({ category_id: category }));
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
    const toCategory = await partner
      .from("planned_items")
      .update({ category_id: category })
      .eq("id", billId);
    expect(toCategory.error?.message).toMatch(/category_archived/);
    const toReserve = await partner
      .from("planned_items")
      .update({ reserve_id: viagem })
      .eq("id", contributionId);
    expect(toReserve.error?.message).toMatch(/reserve_archived/);
  });

  it("keeps an archived Category or Reserve on an unrelated edit", async () => {
    const billId = await item(bill({ category_id: category }));
    const contributionId = await item(contribution(viagem));
    await archive();
    for (const id of [billId, contributionId]) {
      const { error } = await partner.from("planned_items").update({ amount: 1 }).eq("id", id);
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
    insertItem(bill({ period: period(by), date: tenth(period(by)), copied_from: from }));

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
    await partner.from("planned_items").delete().eq("id", data!.id);
    const { error } = await copyInto(1);
    expect(error).toBeNull();
  });

  it("become ordinary items when the source item is deleted", async () => {
    const { data } = await copyInto(1);
    const deleted = await partner.from("planned_items").delete().eq("id", source);
    expect(deleted.error).toBeNull();
    const { data: copy } = await partner
      .from("planned_items")
      .select("copied_from")
      .eq("id", data!.id)
      .single();
    expect(copy?.copied_from).toBeNull();
  });
});

describe("access to Planned items", () => {
  let id: string;
  beforeEach(async () => {
    await setOpeningBalance();
    id = await item(bill());
  });

  const outsider = (who: "anonymous" | "stranger") =>
    who === "anonymous" ? Promise.resolve(anonymousClient()) : signedInClient(who);

  it.each(["anonymous", "stranger"] as const)("shows %s nothing", async (who) => {
    const client = await outsider(who);
    const { data } = await client.from("planned_items").select("*");
    expect(data ?? []).toEqual([]);
  });

  it.each(["anonymous", "stranger"] as const)("refuses %s any write", async (who) => {
    const client = await outsider(who);
    const created = await insertItem(bill({ name: "Intrusa" }), client);
    expect(created.error?.code).toBe("42501");
    await client.from("planned_items").update({ amount: 1 }).eq("id", id);
    await client.from("planned_items").delete().eq("id", id);
    const { data } = await partner.from("planned_items").select("amount").eq("id", id).single();
    expect(data?.amount).toBe(200_000);
  });

  it("lets the other Partner see and change them", async () => {
    const bruno = await signedInClient("partnerB");
    const { error } = await bruno.from("planned_items").update({ amount: 1 }).eq("id", id);
    expect(error).toBeNull();
  });
});

// Links ------------------------------------------------------------------------

const transaction = {
  income: (fields: Record<string, unknown> = {}) => ({
    kind: "income",
    amount: 600_000,
    date: today(),
    earner_id: partnerIds.partnerB,
    ...fields,
  }),
  expense: (fields: Record<string, unknown> = {}) => ({
    kind: "expense",
    amount: 210_000,
    date: today(),
    category_id: moradia,
    ...fields,
  }),
  contribution: (reserveId: string, fields: Record<string, unknown> = {}) => ({
    kind: "contribution",
    amount: 100_000,
    date: today(),
    reserve_id: reserveId,
    ...fields,
  }),
};

function record(row: Record<string, unknown>) {
  return partner.from("transactions").insert(row).select("id, planned_item_id").single();
}

/** Records a Transaction and returns its id, failing the test if it can't. */
async function recorded(row: Record<string, unknown>) {
  const { data, error } = await record(row);
  if (error) throw new Error(error.message);
  return data.id as string;
}

function link(transactionId: string, itemId: string | null) {
  return partner
    .from("transactions")
    .update({ planned_item_id: itemId })
    .eq("id", transactionId)
    .select("planned_item_id")
    .single();
}

async function linkOf(transactionId: string) {
  const { data, error } = await partner
    .from("transactions")
    .select("planned_item_id")
    .eq("id", transactionId)
    .single();
  if (error) throw new Error(error.message);
  return data.planned_item_id as string | null;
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
      const { data, error } = await record({ ...row, planned_item_id: itemId });
      expect(error, row.kind).toBeNull();
      expect(data?.planned_item_id).toBe(itemId);
    }
  });

  it("links a Transaction recorded before", async () => {
    const id = await recorded(transaction.expense());
    const { data, error } = await link(id, aluguel);
    expect(error).toBeNull();
    expect(data?.planned_item_id).toBe(aluguel);
  });

  it("accepts a different Category, Earner, date and amount", async () => {
    const bill = await recorded(
      transaction.expense({ amount: 1, category_id: mercado, date: daysAgo(1) }),
    );
    expect((await link(bill, aluguel)).error).toBeNull();
    const earned = await recorded(transaction.income({ earner_id: partnerIds.partnerB }));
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
      () => ({ ...transaction.contribution(caixinha), kind: "withdrawal" }),
      () => caixinhaItem,
    ],
  ])("refuses linking %s", async (_, row, itemId) => {
    const recordedLinked = await record({ ...row(), planned_item_id: itemId() });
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
    await recorded({ ...transaction.expense(), planned_item_id: aluguel });
    const { error } = await record({ ...transaction.expense(), planned_item_id: aluguel });
    expect(error?.code).toBe("23505");
  });

  it("refuses moving a link to a second item", async () => {
    const internet = await item(bill({ name: "Internet" }));
    const id = await recorded({ ...transaction.expense(), planned_item_id: aluguel });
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
    const { data } = await partner
      .from("transactions")
      .select("planned_item_id")
      .not("planned_item_id", "is", null);
    return (data ?? []).map((row) => row.planned_item_id);
  }

  it("ends when the Transaction is deleted", async () => {
    const id = await recorded({ ...transaction.expense(), planned_item_id: aluguel });
    await partner.from("transactions").delete().eq("id", id);
    expect(await linkedItems()).toEqual([]);
  });

  it.each([
    ["moved to another Period", "income", () => ({ period: period(-1) })],
    [
      "changed into an Expense",
      "income",
      () => ({ kind: "expense", earner_id: null, category_id: moradia }),
    ],
    ["made a refund", "expense", () => ({ amount: -5_000 })],
    ["moved to another Reserve", "contribution", () => ({ reserve_id: investimentos })],
  ] as const)("ends when the Transaction is %s, saving the change", async (_, kind, change) => {
    const row = {
      income: () => ({ ...transaction.income(), planned_item_id: salario }),
      expense: () => ({ ...transaction.expense(), planned_item_id: aluguel }),
      contribution: () => ({ ...transaction.contribution(caixinha), planned_item_id: caixinhaItem }),
    }[kind]();
    const id = await recorded(row);
    const { data, error } = await partner
      .from("transactions")
      .update(change())
      .eq("id", id)
      .select("planned_item_id")
      .single();
    expect(error).toBeNull();
    expect(data?.planned_item_id).toBeNull();
  });

  it("stays through a change that still qualifies", async () => {
    const id = await recorded({ ...transaction.expense(), planned_item_id: aluguel });
    const { data } = await partner
      .from("transactions")
      .update({ amount: 220_000, category_id: mercado, date: daysAgo(1) })
      .eq("id", id)
      .select("planned_item_id")
      .single();
    expect(data?.planned_item_id).toBe(aluguel);
  });

  it("ends when the Partner unlinks, keeping the Transaction", async () => {
    const id = await recorded({ ...transaction.expense(), planned_item_id: aluguel });
    const { data, error } = await link(id, null);
    expect(error).toBeNull();
    expect(data?.planned_item_id).toBeNull();
  });

  it("keeps the Transaction when the item is deleted", async () => {
    const id = await recorded({ ...transaction.expense(), planned_item_id: aluguel });
    const deleted = await partner.from("planned_items").delete().eq("id", aluguel);
    expect(deleted.error).toBeNull();
    expect(await linkOf(id)).toBeNull();
  });

  it("keeps a linked item editable", async () => {
    await recorded({ ...transaction.expense(), planned_item_id: aluguel });
    const { error } = await partner
      .from("planned_items")
      .update({ amount: 210_000, date: tenth(period(1)), category_id: mercado })
      .eq("id", aluguel);
    expect(error).toBeNull();
  });

  it("refuses moving a linked contribution to another Reserve", async () => {
    await recorded({ ...transaction.contribution(caixinha), planned_item_id: caixinhaItem });
    const { error } = await partner
      .from("planned_items")
      .update({ reserve_id: investimentos })
      .eq("id", caixinhaItem);
    expect(error?.message).toMatch(/plan_link_mismatch/);
  });

  it("lets a pending contribution move to another Reserve", async () => {
    const { error } = await partner
      .from("planned_items")
      .update({ reserve_id: investimentos })
      .eq("id", caixinhaItem);
    expect(error).toBeNull();
  });
});
