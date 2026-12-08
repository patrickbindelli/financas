import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  anonymousClient,
  deleteTestCategories,
  signedInClient,
  TEST_PREFIX,
} from "./clients";

const DEFAULTS = {
  fixed: [
    "Moradia",
    "Contas da casa",
    "Saúde",
    "Educação",
    "Assinaturas",
    "Seguros",
    "Impostos e taxas",
  ],
  variable: [
    "Cartão de crédito",
    "Mercado",
    "Alimentação fora",
    "Transporte",
    "Farmácia",
    "Lazer",
    "Casa e manutenção",
    "Outros",
  ],
};

let partner: SupabaseClient;

beforeAll(async () => {
  partner = await signedInClient("partnerA");
});
afterAll(deleteTestCategories);

async function cardBill() {
  const { data } = await partner
    .from("categories")
    .select("id, name, kind")
    .eq("is_card_bill", true)
    .single();
  return data!;
}

describe("default Categories", () => {
  it("starts with the fifteen defaults and their Kinds", async () => {
    const { data } = await partner
      .from("categories")
      .select("name, kind")
      .not("name", "ilike", `${TEST_PREFIX}%`);
    const byKind = (kind: string) =>
      data!.filter((c) => c.kind === kind).map((c) => c.name).sort();
    expect(byKind("fixed")).toEqual([...DEFAULTS.fixed].sort());
    expect(byKind("variable")).toEqual([...DEFAULTS.variable].sort());
  });

  it("marks Cartão de crédito as the one Card bill Category", async () => {
    const { data } = await partner
      .from("categories")
      .select("name")
      .eq("is_card_bill", true);
    expect(data).toEqual([{ name: "Cartão de crédito" }]);
  });
});

describe("Category rules held by the database", () => {
  it("rejects a second active Category with the same name, ignoring case and spaces", async () => {
    const name = `${TEST_PREFIX} Duplicada`;
    await partner.from("categories").insert({ name, kind: "variable" });
    const { error } = await partner
      .from("categories")
      .insert({ name: `  ${name.toUpperCase()} `, kind: "fixed" });
    expect(error?.code).toBe("23505");
  });

  it("stores names without surrounding spaces", async () => {
    const { data } = await partner
      .from("categories")
      .insert({ name: `  ${TEST_PREFIX} Espaços  `, kind: "fixed" })
      .select("name")
      .single();
    expect(data?.name).toBe(`${TEST_PREFIX} Espaços`);
  });

  it("allows reusing the name of an archived Category", async () => {
    const name = `${TEST_PREFIX} Reuso`;
    await partner
      .from("categories")
      .insert({ name, kind: "variable", archived_at: new Date().toISOString() });
    const { error } = await partner.from("categories").insert({ name, kind: "variable" });
    expect(error).toBeNull();
  });

  it("refuses to delete a Category", async () => {
    const { data: created } = await partner
      .from("categories")
      .insert({ name: `${TEST_PREFIX} Apagar`, kind: "fixed" })
      .select("id")
      .single();
    const { error } = await partner.from("categories").delete().eq("id", created!.id);
    expect(error?.code).toBe("42501");
  });

  it("refuses to archive the Card bill Category", async () => {
    const { id } = await cardBill();
    const { error } = await partner
      .from("categories")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);
    expect(error?.code).toBe("23514");
  });

  it("refuses to make the Card bill Category Fixed", async () => {
    const { id } = await cardBill();
    const { error } = await partner
      .from("categories")
      .update({ kind: "fixed" })
      .eq("id", id);
    expect(error?.code).toBe("23514");
  });

  it("refuses to unmark the Card bill Category", async () => {
    const { id } = await cardBill();
    const { error } = await partner
      .from("categories")
      .update({ is_card_bill: false })
      .eq("id", id);
    expect(error?.code).toBe("23514");
  });

  it("refuses a second Card bill Category", async () => {
    const { error } = await partner
      .from("categories")
      .insert({ name: `${TEST_PREFIX} Outro cartão`, kind: "variable", is_card_bill: true });
    expect(error?.code).toBe("23505");
  });

  it("lets a Partner rename the Card bill Category", async () => {
    const { id, name } = await cardBill();
    try {
      const { error } = await partner
        .from("categories")
        .update({ name: "Cartões" })
        .eq("id", id);
      expect(error).toBeNull();
    } finally {
      await partner.from("categories").update({ name }).eq("id", id);
    }
  });
});

describe("Categories are protected at the source", () => {
  it.each(["anonymous", "stranger"] as const)("shows %s no Categories", async (who) => {
    const client = who === "anonymous" ? anonymousClient() : await signedInClient(who);
    const { data } = await client.from("categories").select("*");
    expect(data ?? []).toEqual([]);
  });

  it.each(["anonymous", "stranger"] as const)(
    "refuses to let %s create a Category",
    async (who) => {
      const client = who === "anonymous" ? anonymousClient() : await signedInClient(who);
      const { error } = await client
        .from("categories")
        .insert({ name: `${TEST_PREFIX} Intrusa`, kind: "fixed" });
      expect(error?.code).toBe("42501");
    },
  );
});
