import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { type CalendarDate, today } from "@/lib/dates/dates";
import { setOpeningBalance } from "@/lib/opening-balance/opening-balance";
import {
  archiveReserve,
  createReserve,
  deleteAdjustment,
  getReserve,
  listReserves,
  recordAdjustment,
  type ReserveInput,
  restoreReserve,
  updateAdjustment,
  updateReserve,
} from "@/lib/reserves/reserves";
import { createTransaction } from "@/lib/transactions/transactions";

import { resetLedger, run } from "./db";

const db = "partnerA";

function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const look = { color: "green", icon: "piggy-bank" } as const;

beforeEach(resetLedger);
afterAll(resetLedger);

async function opened() {
  const result = await run(db, setOpeningBalance, { amount: "0", negative: false, date: daysAgo(90) });
  if (!result.ok) throw new Error(result.error);
}

async function aReserve(values: Partial<ReserveInput> = {}) {
  const result = await run(db, createReserve, { name: "Caixinha", ...look, ...values });
  if (!result.ok) throw new Error(result.error);
  return result.reserve;
}

describe("createReserve", () => {
  it("asks for the Opening balance first", async () => {
    expect(await run(db, createReserve, { name: "Caixinha", ...look })).toEqual({
      ok: false,
      error: "Informe o saldo inicial antes de criar reservas.",
    });
  });

  it("creates a Reserve holding its Starting balance, R$ 0,00 when left empty", async () => {
    await opened();
    const viagem = await aReserve({ name: "Viagem", startingBalance: "" });
    const investimentos = await aReserve({ name: "Investimentos", startingBalance: "25.000,00" });
    expect(viagem.balance).toBe(0);
    expect(investimentos.balance).toBe(2_500_000);
    expect((await run(db, listReserves)).active.map((r) => r.name)).toEqual(["Investimentos", "Viagem"]);
  });

  it("refuses a name in use, ignoring case and spaces", async () => {
    await opened();
    await aReserve();
    expect(await run(db, createReserve, { name: " caixinha ", ...look })).toEqual({
      ok: false,
      error: "Já existe uma reserva ativa com esse nome.",
    });
  });

  it("refuses an empty name", async () => {
    await opened();
    expect(await run(db, createReserve, { name: "  ", ...look })).toEqual({
      ok: false,
      error: "Informe um nome para a reserva.",
      field: "name",
    });
  });
});

describe("updateReserve", () => {
  it("refuses a Starting balance below what was withdrawn", async () => {
    await opened();
    const caixinha = await aReserve({ startingBalance: "100,00" });
    await run(db, createTransaction, {
      kind: "withdrawal",
      amount: "60,00",
      date: daysAgo(1),
      reserveId: caixinha.id,
    });
    expect(
      await run(db, updateReserve, caixinha.id, { name: "Caixinha", ...look, startingBalance: "59,99" }),
    ).toEqual({
      ok: false,
      error: "A reserva ficaria com saldo negativo.",
      field: "startingBalance",
    });
  });
});

describe("archiveReserve", () => {
  it("refuses a Reserve that still holds money", async () => {
    await opened();
    const caixinha = await aReserve({ startingBalance: "1,00" });
    expect(await run(db, archiveReserve, caixinha.id)).toEqual({
      ok: false,
      error: "Só dá para arquivar uma reserva com saldo zero. Resgate o que sobrou antes.",
    });
  });
});

describe("restoreReserve", () => {
  it("refuses while an active Reserve has the same name", async () => {
    await opened();
    const old = await aReserve();
    await run(db, archiveReserve, old.id);
    await aReserve();
    expect(await run(db, restoreReserve, old.id)).toEqual({
      ok: false,
      error: "Já existe uma reserva ativa com esse nome. Renomeie-a antes de restaurar esta.",
    });
  });
});

describe("recordAdjustment", () => {
  beforeEach(opened);

  it("stores the difference from the current balance", async () => {
    const investimentos = await aReserve({ startingBalance: "10.400,00" });
    const result = await run(db, recordAdjustment, investimentos.id, {
      realBalance: "10.432,17",
      date: daysAgo(1),
    });
    expect(result.ok).toBe(true);

    const found = await run(db, getReserve, investimentos.id);
    expect(found?.reserve.balance).toBe(1_043_217);
    expect(found?.entries).toEqual([
      expect.objectContaining({ kind: "adjustment", amount: 3_217, date: daysAgo(1) }),
    ]);
  });

  it("saves nothing when the real balance is the current one", async () => {
    const investimentos = await aReserve({ startingBalance: "10.400,00" });
    expect(
      await run(db, recordAdjustment, investimentos.id, { realBalance: "10.400,00", date: daysAgo(1) }),
    ).toEqual({
      ok: false,
      error: "O saldo informado é igual ao atual. Não há o que ajustar.",
      field: "realBalance",
    });
  });

  it("points a refused date at the date field", async () => {
    const investimentos = await aReserve();
    expect(
      await run(db, recordAdjustment, investimentos.id, { realBalance: "1,00", date: daysAgo(91) }),
    ).toEqual({
      ok: false,
      error: "Essa data é anterior ao saldo inicial, que já inclui essa movimentação.",
      field: "date",
    });
  });
});

describe("updateAdjustment", () => {
  it("refuses a change that leaves the Reserve below zero", async () => {
    await opened();
    const caixinha = await aReserve();
    const recorded = await run(db, recordAdjustment, caixinha.id, { realBalance: "50,00", date: daysAgo(1) });
    if (!recorded.ok) throw new Error(recorded.error);
    expect(
      await run(db, updateAdjustment, recorded.id, { amount: "50,01", loss: true, date: daysAgo(1) }),
    ).toEqual({ ok: false, error: "A reserva ficaria com saldo negativo." });
  });
});

describe("deleteAdjustment", () => {
  it("says when the adjustment is already gone", async () => {
    await opened();
    const caixinha = await aReserve();
    const recorded = await run(db, recordAdjustment, caixinha.id, { realBalance: "5,00", date: daysAgo(1) });
    if (!recorded.ok) throw new Error(recorded.error);
    await run(db, deleteAdjustment, recorded.id);
    expect(await run(db, deleteAdjustment, recorded.id)).toEqual({
      ok: false,
      error: "Esse ajuste não existe mais. Outra pessoa pode tê-lo excluído.",
    });
  });
});
