import { beforeEach, describe, expect, it } from "vitest";

import { today } from "@/lib/dates/dates";
import { setOpeningBalance } from "@/lib/opening-balance/opening-balance";
import { createTransaction, getTransaction, listPartners } from "@/lib/transactions/transactions";

import { partnerIds, resetLedger, run } from "./db";

beforeEach(async () => {
  await resetLedger();
  const result = await run("partnerA", setOpeningBalance, {
    amount: "1.000,00",
    negative: false,
    date: today(),
  });
  if (!result.ok) throw new Error(result.error);
});

describe("data is written for the acting Partner", () => {
  it("lets a Partner read both Partners", async () => {
    expect((await run("partnerB", listPartners)).map((p) => p.name)).toEqual(["Ana", "Bruno"]);
  });

  it.each(["partnerA", "partnerB"] as const)(
    "records %s as the Recorder of what they write",
    async (who) => {
      const result = await run(who, createTransaction, {
        kind: "income",
        amount: "100,00",
        date: today(),
        earnerId: partnerIds.partnerA,
      });
      if (!result.ok) throw new Error(result.error);

      const stored = await run("partnerA", getTransaction, result.id);
      expect(stored?.recorder.id).toBe(partnerIds[who]);
    },
  );
});
