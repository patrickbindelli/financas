import { eq, ilike, not } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import * as schema from "@/db/schema";
import {
  CARD_BILL_APPEARANCE,
  CATEGORY_COLORS,
  CATEGORY_ICON_KEYS,
  DEFAULT_APPEARANCE,
  NEUTRAL_APPEARANCE,
} from "@/lib/categories/appearance";

import { asPartner, attempt, db, deleteTestCategories, resetLedger, TEST_PREFIX } from "./db";

const { categories } = schema;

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

afterAll(deleteTestCategories);

type NewCategory = typeof categories.$inferInsert;

/** Inserts Categories as a Partner, as the app would. */
const insert = (values: NewCategory | NewCategory[]) =>
  asPartner("partnerA", (tx) => tx.insert(categories).values(values as NewCategory).returning());

/** Changes a Category as a Partner. */
const update = (id: string, values: Partial<NewCategory>) =>
  asPartner("partnerA", (tx) => tx.update(categories).set(values).where(eq(categories.id, id)));

async function cardBill() {
  const [row] = await db
    .select({ id: categories.id, name: categories.name, kind: categories.kind })
    .from(categories)
    .where(eq(categories.isCardBill, true));
  return row;
}

/** The defaults: every Category not made by a test. */
const defaults = () => db.select().from(categories).where(not(ilike(categories.name, `${TEST_PREFIX}%`)));

describe("default Categories", () => {
  it("starts with the fifteen defaults and their Kinds", async () => {
    const data = await defaults();
    const byKind = (kind: string) =>
      data!.filter((c) => c.kind === kind).map((c) => c.name).sort();
    expect(byKind("fixed")).toEqual([...DEFAULTS.fixed].sort());
    expect(byKind("variable")).toEqual([...DEFAULTS.variable].sort());
  });

  it("marks Cartão de crédito as the one Card bill Category", async () => {
    const data = await db
      .select({ name: categories.name })
      .from(categories)
      .where(eq(categories.isCardBill, true));
    expect(data).toEqual([{ name: "Cartão de crédito" }]);
  });
});

describe("Category colour and icon", () => {
  it("gives each default Category its own colour and icon", async () => {
    const data = await defaults();
    const expected = data!.map((c) => ({
      name: c.name,
      ...(c.isCardBill ? CARD_BILL_APPEARANCE : DEFAULT_APPEARANCE[c.name]),
    }));
    expect(data!.map(({ name, color, icon }) => ({ name, color, icon }))).toEqual(expected);
    expect(data!.find((c) => c.name === "Cartão de crédito")?.icon).toBe("credit-card");
  });

  it("gives a Category with no default namesake the neutral colour and generic icon", async () => {
    const [{ color, icon }] = await insert({ name: `${TEST_PREFIX} Pets`, kind: "variable" });
    expect({ color, icon }).toEqual({ color: NEUTRAL_APPEARANCE.color, icon: NEUTRAL_APPEARANCE.icon });
    expect(NEUTRAL_APPEARANCE).toEqual({ color: "slate", icon: "tag" });
  });

  it.each(CATEGORY_COLORS)("accepts the colour %s", async (color) => {
    const { error } = await attempt(() =>
      insert({ name: `${TEST_PREFIX} Cor ${color}`, kind: "variable", color }),
    );
    expect(error).toBeNull();
  });

  it.each(CATEGORY_ICON_KEYS)("accepts the icon %s", async (icon) => {
    const { error } = await attempt(() =>
      insert({ name: `${TEST_PREFIX} Ícone ${icon}`, kind: "variable", icon }),
    );
    expect(error).toBeNull();
  });

  it.each([
    ["color", "chartreuse"],
    ["icon", "rocket-ship-of-doom"],
  ])("rejects an unknown %s", async (column, value) => {
    const { error } = await attempt(() =>
      insert({ name: `${TEST_PREFIX} Desconhecida`, kind: "variable", [column]: value }),
    );
    expect(error?.code).toBe("23514");
  });
});

// Reserves share the Category colours and icons, checked by a list of their own.
describe("Reserve colour and icon", () => {
  beforeAll(async () => {
    await resetLedger();
    await db.insert(schema.openingBalance).values({ amount: 0, date: "2026-01-01" });
  });
  afterAll(resetLedger);

  it.each(CATEGORY_COLORS)("accepts the colour %s", async (color) => {
    const { error } = await attempt(() =>
      asPartner("partnerA", (tx) =>
        tx.insert(schema.reserves).values({ name: `${TEST_PREFIX} Cor ${color}`, color }),
      ),
    );
    expect(error).toBeNull();
  });

  it.each(CATEGORY_ICON_KEYS)("accepts the icon %s", async (icon) => {
    const { error } = await attempt(() =>
      asPartner("partnerA", (tx) =>
        tx.insert(schema.reserves).values({ name: `${TEST_PREFIX} Ícone ${icon}`, icon }),
      ),
    );
    expect(error).toBeNull();
  });
});

describe("Category rules held by the database", () => {
  it("rejects a second active Category with the same name, ignoring case and spaces", async () => {
    const name = `${TEST_PREFIX} Duplicada`;
    await insert({ name, kind: "variable" });
    const { error } = await attempt(() =>
      insert({ name: `  ${name.toUpperCase()} `, kind: "fixed" }),
    );
    expect(error?.code).toBe("23505");
  });

  it("stores names without surrounding spaces", async () => {
    const [data] = await insert({ name: `  ${TEST_PREFIX} Espaços  `, kind: "fixed" });
    expect(data?.name).toBe(`${TEST_PREFIX} Espaços`);
  });

  it("allows reusing the name of an archived Category", async () => {
    const name = `${TEST_PREFIX} Reuso`;
    await insert({ name, kind: "variable", archivedAt: new Date().toISOString() });
    const { error } = await attempt(() => insert({ name, kind: "variable" }));
    expect(error).toBeNull();
  });

  it("refuses to archive the Card bill Category", async () => {
    const { id } = await cardBill();
    const { error } = await attempt(() => update(id, { archivedAt: new Date().toISOString() }));
    expect(error?.code).toBe("23514");
  });

  it("refuses to make the Card bill Category Fixed", async () => {
    const { id } = await cardBill();
    const { error } = await attempt(() => update(id, { kind: "fixed" }));
    expect(error?.code).toBe("23514");
  });

  it("refuses to unmark the Card bill Category", async () => {
    const { id } = await cardBill();
    const { error } = await attempt(() => update(id, { isCardBill: false }));
    expect(error?.code).toBe("23514");
  });

  it("refuses a second Card bill Category", async () => {
    const { error } = await attempt(() =>
      insert({ name: `${TEST_PREFIX} Outro cartão`, kind: "variable", isCardBill: true }),
    );
    expect(error?.code).toBe("23505");
  });

  it("lets a Partner rename the Card bill Category", async () => {
    const { id, name } = await cardBill();
    try {
      const { error } = await attempt(() => update(id, { name: "Cartões" }));
      expect(error).toBeNull();
    } finally {
      await update(id, { name });
    }
  });
});
