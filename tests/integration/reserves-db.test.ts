import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { type CalendarDate, today } from "@/lib/dates/dates";

import { anonymousClient, partnerIds, resetLedger, signedInClient } from "./clients";

let partner: SupabaseClient;
let mercado: string;

/** A date `n` days before today in São Paulo. */
function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const OPENING_DATE = daysAgo(90);

beforeAll(async () => {
  partner = await signedInClient("partnerA");
  const { data } = await partner.from("categories").select("id").eq("name", "Mercado").single();
  mercado = data!.id;
});
beforeEach(resetLedger);
afterAll(resetLedger);

async function setOpeningBalance(date = OPENING_DATE) {
  const { error } = await partner.from("opening_balance").insert({ amount: 100_000, date });
  if (error) throw new Error(error.message);
}

function createReserve(fields: Record<string, unknown> = {}, client = partner) {
  return client
    .from("reserves")
    .insert({ name: "Caixinha", color: "green", icon: "piggy-bank", ...fields })
    .select("id, name, starting_balance")
    .single();
}

/** Creates a Reserve and returns its id, failing the test if it can't. */
async function reserve(fields: Record<string, unknown> = {}) {
  const { data, error } = await createReserve(fields);
  if (error) throw new Error(error.message);
  return data.id as string;
}

describe("Reserve rules held by the database", () => {
  it("refuses a Reserve while there is no Opening balance", async () => {
    const { error } = await createReserve();
    expect(error?.message).toMatch(/opening_balance_missing/);
  });

  describe("with an Opening balance", () => {
    beforeEach(() => setOpeningBalance());

    it("starts with a Starting balance of zero", async () => {
      const { data, error } = await createReserve();
      expect(error).toBeNull();
      expect(data?.starting_balance).toBe(0);
    });

    it("refuses a negative Starting balance", async () => {
      const { error } = await createReserve({ starting_balance: -1 });
      expect(error?.code).toBe("23514");
    });

    it("refuses an empty name", async () => {
      const { error } = await createReserve({ name: "  " });
      expect(error?.code).toBe("23514");
    });

    it("stores names without surrounding spaces", async () => {
      const { data } = await createReserve({ name: "  Viagem " });
      expect(data?.name).toBe("Viagem");
    });

    it("refuses a second active Reserve with the same name, ignoring case and spaces", async () => {
      await reserve();
      const { error } = await createReserve({ name: " caixinha " });
      expect(error?.code).toBe("23505");
    });

    it("refuses creating a Reserve already archived", async () => {
      const { error } = await createReserve({
        starting_balance: 50_000,
        archived_at: new Date().toISOString(),
      });
      expect(error?.message).toMatch(/reserve_archived/);
    });

    it("allows reusing the name of an archived Reserve", async () => {
      const id = await reserve();
      await partner.from("reserves").update({ archived_at: new Date().toISOString() }).eq("id", id);
      const { error } = await createReserve();
      expect(error).toBeNull();
    });
  });
});

const move = (kind: "contribution" | "withdrawal", reserveId: string | null, fields = {}) => ({
  kind,
  amount: 50_000,
  date: daysAgo(1),
  reserve_id: reserveId,
  ...fields,
});

function insertTransaction(row: Record<string, unknown>) {
  return partner.from("transactions").insert(row).select("id, spender_id").single();
}

describe("the Contribution and Withdrawal shape", () => {
  let caixinha: string;
  beforeEach(async () => {
    await setOpeningBalance();
    caixinha = await reserve({ starting_balance: 100_000 });
  });

  it.each(["contribution", "withdrawal"] as const)("accepts a %s with a Reserve", async (kind) => {
    const { data, error } = await insertTransaction(move(kind, caixinha));
    expect(error).toBeNull();
    expect(data?.spender_id).toBeNull();
  });

  it.each(["contribution", "withdrawal"] as const)("refuses a %s without a Reserve", async (kind) => {
    const { error } = await insertTransaction(move(kind, null));
    expect(error?.message).toMatch(/transactions_reserve_shape/);
  });

  it.each([
    ["is zero", () => ({ amount: 0 })],
    ["is negative", () => ({ amount: -100 })],
    ["has a Category", () => ({ category_id: mercado })],
    ["has an Earner", () => ({ earner_id: partnerIds.partnerA })],
    ["has a Spender", () => ({ spender_id: partnerIds.partnerA })],
  ])("refuses a Contribution or Withdrawal that %s", async (_, fields) => {
    for (const kind of ["contribution", "withdrawal"] as const) {
      const { error } = await insertTransaction(move(kind, caixinha, fields()));
      expect(error?.code, kind).toBe("23514");
    }
  });

  it.each([
    ["an Income", () => ({ kind: "income", earner_id: partnerIds.partnerA })],
    ["an Expense", () => ({ kind: "expense", category_id: mercado })],
  ])("refuses a Reserve on %s", async (_, row) => {
    const { error } = await insertTransaction({
      amount: 1000,
      date: daysAgo(1),
      reserve_id: caixinha,
      ...row(),
    });
    expect(error?.code).toBe("23514");
  });
});

async function archiveReserve(id: string) {
  return partner.from("reserves").update({ archived_at: new Date().toISOString() }).eq("id", id);
}

describe("archived Reserves", () => {
  let viagem: string;
  let contribution: string;
  let withdrawal: string;
  beforeEach(async () => {
    await setOpeningBalance();
    viagem = await reserve({ name: "Viagem" });
    const { data } = await insertTransaction(move("contribution", viagem, { amount: 30_000 }));
    contribution = data!.id;
    const { data: out } = await insertTransaction(move("withdrawal", viagem, { amount: 30_000 }));
    withdrawal = out!.id;
  });

  it("can be archived once empty", async () => {
    const { error } = await archiveReserve(viagem);
    expect(error).toBeNull();
  });

  it("refuses archiving a Reserve that still holds money", async () => {
    await insertTransaction(move("contribution", viagem, { amount: 5_000 }));
    const { error } = await archiveReserve(viagem);
    expect(error?.message).toMatch(/reserve_not_empty/);
  });

  it("refuses archiving a Reserve whose Starting balance is not zero", async () => {
    const investimentos = await reserve({ name: "Investimentos", starting_balance: 1 });
    const { error } = await archiveReserve(investimentos);
    expect(error?.message).toMatch(/reserve_not_empty/);
  });

  describe("once archived", () => {
    beforeEach(async () => {
      const { error } = await archiveReserve(viagem);
      if (error) throw new Error(error.message);
    });

    it.each(["contribution", "withdrawal"] as const)("refuses a new %s", async (kind) => {
      const { error } = await insertTransaction(move(kind, viagem));
      expect(error?.message).toMatch(/reserve_archived/);
    });

    it("refuses moving a Contribution into it", async () => {
      const caixinha = await reserve();
      const { data } = await insertTransaction(move("contribution", caixinha));
      const { error } = await partner
        .from("transactions")
        .update({ reserve_id: viagem })
        .eq("id", data!.id);
      expect(error?.message).toMatch(/reserve_archived/);
    });

    it("refuses changing the amount of its Contribution", async () => {
      const { error } = await partner
        .from("transactions")
        .update({ amount: 30_001 })
        .eq("id", contribution);
      expect(error?.message).toMatch(/reserve_archived/);
    });

    it("lets a Partner change only the description of its Contribution", async () => {
      const { data, error } = await partner
        .from("transactions")
        .update({ description: "Passagens" })
        .eq("id", contribution)
        .select("reserve_id")
        .single();
      expect(error).toBeNull();
      expect(data?.reserve_id).toBe(viagem);
    });

    // Each of these would leave money in the archived Reserve, or take it out.
    it.each([
      ["deleting its Withdrawal", () => partner.from("transactions").delete().eq("id", withdrawal)],
      ["deleting its Contribution", () => partner.from("transactions").delete().eq("id", contribution)],
      [
        "turning its Withdrawal into an Expense",
        () =>
          partner
            .from("transactions")
            .update({ kind: "expense", reserve_id: null, category_id: mercado })
            .eq("id", withdrawal),
      ],
      [
        "moving its Withdrawal to another Reserve",
        async () => {
          const caixinha = await reserve({ starting_balance: 100_000 });
          return partner.from("transactions").update({ reserve_id: caixinha }).eq("id", withdrawal);
        },
      ],
    ])("refuses %s", async (_, write) => {
      const { error } = await write();
      expect(error?.message).toMatch(/reserve_archived/);
      expect(await balanceOf(viagem)).toBe(0);
    });

    it("refuses changing its Starting balance", async () => {
      const { error } = await partner
        .from("reserves")
        .update({ starting_balance: 50_000 })
        .eq("id", viagem);
      expect(error?.message).toMatch(/reserve_archived/);
      expect(await balanceOf(viagem)).toBe(0);
    });

    it("lets a Partner rename it", async () => {
      const { error } = await partner.from("reserves").update({ name: "Viagem 2026" }).eq("id", viagem);
      expect(error).toBeNull();
    });

    it("lets a Partner change only the date of its Withdrawal", async () => {
      const { error } = await partner
        .from("transactions")
        .update({ date: daysAgo(2) })
        .eq("id", withdrawal);
      expect(error).toBeNull();
    });

    it("can be restored", async () => {
      const { error } = await partner.from("reserves").update({ archived_at: null }).eq("id", viagem);
      expect(error).toBeNull();
    });
  });
});

function insertAdjustment(reserveId: string, fields: Record<string, unknown> = {}) {
  return partner
    .from("balance_adjustments")
    .insert({ reserve_id: reserveId, amount: 3_217, date: daysAgo(1), ...fields })
    .select("id, created_by")
    .single();
}

async function balanceOf(id: string) {
  const { data, error } = await partner
    .from("reserve_balances")
    .select("balance")
    .eq("reserve_id", id)
    .single();
  if (error) throw new Error(error.message);
  return data.balance as number;
}

describe("recording a Balance adjustment from the real balance", () => {
  let investimentos: string;
  beforeEach(async () => {
    await setOpeningBalance();
    investimentos = await reserve({ name: "Investimentos", starting_balance: 1_040_000 });
  });

  const record = (realBalance: number, reserveId = investimentos) =>
    partner.rpc("record_balance_adjustment", {
      reserve_id: reserveId,
      real_balance: realBalance,
      on_date: daysAgo(1),
    });

  it("stores the difference from the balance at the moment it is saved", async () => {
    await insertTransaction(move("withdrawal", investimentos, { amount: 20_000 }));
    const { data, error } = await record(1_043_217);
    expect(error).toBeNull();
    const { data: stored } = await partner
      .from("balance_adjustments")
      .select("amount")
      .eq("id", data)
      .single();
    expect(stored?.amount).toBe(1_043_217 - 1_020_000);
    expect(await balanceOf(investimentos)).toBe(1_043_217);
  });

  it("saves nothing when the real balance is the current one", async () => {
    const { error } = await record(1_040_000);
    expect(error?.message).toMatch(/adjustment_unchanged/);
    const { data } = await partner.from("balance_adjustments").select("id");
    expect(data).toEqual([]);
  });

  it("follows the adjustment date rules", async () => {
    const { error } = await partner.rpc("record_balance_adjustment", {
      reserve_id: investimentos,
      real_balance: 1,
      on_date: daysAgo(-1),
    });
    expect(error?.message).toMatch(/transaction_future_date/);
  });

  it("refuses a Reserve the caller can't see", async () => {
    const stranger = await signedInClient("stranger");
    const { error } = await stranger.rpc("record_balance_adjustment", {
      reserve_id: investimentos,
      real_balance: 1,
      on_date: daysAgo(1),
    });
    expect(error).not.toBeNull();
    expect(await balanceOf(investimentos)).toBe(1_040_000);
  });
});

describe("Balance adjustments", () => {
  let investimentos: string;
  beforeEach(async () => {
    await setOpeningBalance();
    investimentos = await reserve({ name: "Investimentos", starting_balance: 1_040_000 });
  });

  it("changes the Reserve's balance and records who made it", async () => {
    const { data, error } = await insertAdjustment(investimentos);
    expect(error).toBeNull();
    expect(data?.created_by).toBe(partnerIds.partnerA);
    expect(await balanceOf(investimentos)).toBe(1_043_217);
  });

  it("is a balance of every movement", async () => {
    await insertTransaction(move("contribution", investimentos, { amount: 50_000 }));
    await insertTransaction(move("contribution", investimentos, { amount: 30_000 }));
    await insertTransaction(move("withdrawal", investimentos, { amount: 20_000 }));
    await insertAdjustment(investimentos, { amount: 1_240 });
    expect(await balanceOf(investimentos)).toBe(1_040_000 + 50_000 + 30_000 - 20_000 + 1_240);
  });

  it("refuses an adjustment of zero", async () => {
    const { error } = await insertAdjustment(investimentos, { amount: 0 });
    expect(error?.code).toBe("23514");
  });

  it("refuses a future date", async () => {
    const { error } = await insertAdjustment(investimentos, { date: daysAgo(-1) });
    expect(error?.message).toMatch(/transaction_future_date/);
  });

  it("refuses a date before the Opening balance", async () => {
    const { error } = await insertAdjustment(investimentos, { date: daysAgo(91) });
    expect(error?.message).toMatch(/transaction_before_opening_balance/);
  });

  it("accepts the Opening balance date", async () => {
    const { error } = await insertAdjustment(investimentos, { date: OPENING_DATE });
    expect(error).toBeNull();
  });

  it("can be edited and deleted", async () => {
    const { data } = await insertAdjustment(investimentos);
    await partner.from("balance_adjustments").update({ amount: 2_317 }).eq("id", data!.id);
    expect(await balanceOf(investimentos)).toBe(1_042_317);
    const { error } = await partner.from("balance_adjustments").delete().eq("id", data!.id);
    expect(error).toBeNull();
    expect(await balanceOf(investimentos)).toBe(1_040_000);
  });

  it("keeps the Opening balance from moving past the earliest adjustment", async () => {
    await insertAdjustment(investimentos, { date: daysAgo(30) });
    const { error } = await partner
      .from("opening_balance")
      .update({ date: daysAgo(29) })
      .eq("id", true);
    expect(error?.message).toMatch(/opening_balance_after_adjustments/);
  });

  it("refuses any adjustment write on an archived Reserve", async () => {
    const viagem = await reserve({ name: "Viagem" });
    const { data } = await insertAdjustment(viagem, { amount: 1_000 });
    await insertAdjustment(viagem, { amount: -1_000 });
    await archiveReserve(viagem);

    const inserted = await insertAdjustment(viagem);
    expect(inserted.error?.message).toMatch(/reserve_archived/);
    const updated = await partner
      .from("balance_adjustments")
      .update({ date: daysAgo(2) })
      .eq("id", data!.id);
    expect(updated.error?.message).toMatch(/reserve_archived/);
    const deleted = await partner.from("balance_adjustments").delete().eq("id", data!.id);
    expect(deleted.error?.message).toMatch(/reserve_archived/);
  });
});

describe("a Reserve's balance never goes below zero", () => {
  let caixinha: string;
  beforeEach(async () => {
    await setOpeningBalance();
    caixinha = await reserve();
  });

  async function holding(amount: number) {
    await insertTransaction(move("contribution", caixinha, { amount }));
  }

  it("refuses withdrawing more than it holds", async () => {
    await holding(30_000);
    const { error } = await insertTransaction(move("withdrawal", caixinha, { amount: 30_001 }));
    expect(error?.message).toMatch(/reserve_negative_balance/);
    expect(await balanceOf(caixinha)).toBe(30_000);
  });

  it("lets a Partner withdraw everything", async () => {
    await holding(30_000);
    const { error } = await insertTransaction(move("withdrawal", caixinha, { amount: 30_000 }));
    expect(error).toBeNull();
    expect(await balanceOf(caixinha)).toBe(0);
  });

  it("refuses raising a Withdrawal past what it holds", async () => {
    await holding(30_000);
    const { data } = await insertTransaction(move("withdrawal", caixinha, { amount: 10_000 }));
    const { error } = await partner
      .from("transactions")
      .update({ amount: 30_001 })
      .eq("id", data!.id);
    expect(error?.message).toMatch(/reserve_negative_balance/);
  });

  describe("with a Contribution that was partly spent", () => {
    let contribution: string;
    beforeEach(async () => {
      const { data } = await insertTransaction(move("contribution", caixinha, { amount: 50_000 }));
      contribution = data!.id;
      await insertTransaction(move("withdrawal", caixinha, { amount: 20_000 }));
    });

    it("refuses deleting the Contribution", async () => {
      const { error } = await partner.from("transactions").delete().eq("id", contribution);
      expect(error?.message).toMatch(/reserve_negative_balance/);
      const { data } = await partner.from("transactions").select("amount").eq("id", contribution);
      expect(data).toEqual([{ amount: 50_000 }]);
    });

    it("refuses moving the Contribution to another Reserve", async () => {
      const viagem = await reserve({ name: "Viagem" });
      const { error } = await partner
        .from("transactions")
        .update({ reserve_id: viagem })
        .eq("id", contribution);
      expect(error?.message).toMatch(/reserve_negative_balance/);
    });
  });

  it("accepts a backdated Withdrawal, since only the current balance counts", async () => {
    await insertTransaction(move("contribution", caixinha, { amount: 50_000, date: daysAgo(3) }));
    const { error } = await insertTransaction(
      move("withdrawal", caixinha, { amount: 40_000, date: daysAgo(8) }),
    );
    expect(error).toBeNull();
  });

  it("refuses a downward adjustment past what it holds", async () => {
    await holding(30_000);
    const { error } = await insertAdjustment(caixinha, { amount: -30_001 });
    expect(error?.message).toMatch(/reserve_negative_balance/);
  });

  it("refuses deleting an upward adjustment that was withdrawn", async () => {
    const { data } = await insertAdjustment(caixinha, { amount: 10_000 });
    await insertTransaction(move("withdrawal", caixinha, { amount: 10_000 }));
    const { error } = await partner.from("balance_adjustments").delete().eq("id", data!.id);
    expect(error?.message).toMatch(/reserve_negative_balance/);
  });

  it("refuses lowering the Starting balance past what was withdrawn", async () => {
    await partner.from("reserves").update({ starting_balance: 10_000 }).eq("id", caixinha);
    await insertTransaction(move("withdrawal", caixinha, { amount: 6_000 }));
    const { error } = await partner
      .from("reserves")
      .update({ starting_balance: 5_999 })
      .eq("id", caixinha);
    expect(error?.message).toMatch(/reserve_negative_balance/);
  });
});

describe("Reserves are protected at the source", () => {
  let caixinha: string;
  beforeEach(async () => {
    await setOpeningBalance();
    caixinha = await reserve();
    await insertAdjustment(caixinha);
  });

  const outsider = (who: "anonymous" | "stranger") =>
    who === "anonymous" ? Promise.resolve(anonymousClient()) : signedInClient(who);

  it.each(["anonymous", "stranger"] as const)("shows %s nothing", async (who) => {
    const client = await outsider(who);
    for (const table of ["reserves", "balance_adjustments", "reserve_balances"]) {
      const { data } = await client.from(table).select("*");
      expect(data ?? [], table).toEqual([]);
    }
  });

  it.each(["anonymous", "stranger"] as const)("refuses %s any write", async (who) => {
    const client = await outsider(who);
    const created = await createReserve({ name: "Intrusa" }, client);
    expect(created.error?.code).toBe("42501");
    const adjusted = await client
      .from("balance_adjustments")
      .insert({ reserve_id: caixinha, amount: 1, date: daysAgo(1) });
    expect(adjusted.error?.code).toBe("42501");

    await client.from("reserves").update({ name: "Roubada" }).eq("id", caixinha);
    await client.from("balance_adjustments").delete().eq("reserve_id", caixinha);
    const { data } = await partner.from("reserves").select("name").eq("id", caixinha).single();
    expect(data?.name).toBe("Caixinha");
    expect(await balanceOf(caixinha)).toBe(3_217);
  });

  it("refuses to delete a Reserve, even for a Partner", async () => {
    const { error } = await partner.from("reserves").delete().eq("id", caixinha);
    expect(error?.code).toBe("42501");
  });
});
