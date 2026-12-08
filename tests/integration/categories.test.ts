import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  type Category,
  createCategory,
  archiveCategory,
  listCategories,
  restoreCategory,
  updateCategory,
} from "@/lib/categories/categories";

import { NEUTRAL_APPEARANCE } from "@/lib/categories/appearance";

import { deleteTestCategories, signedInClient, TEST_PREFIX } from "./clients";

let db: SupabaseClient;
const look = NEUTRAL_APPEARANCE;

beforeAll(async () => {
  db = await signedInClient("partnerA");
});
afterAll(deleteTestCategories);

async function aTestCategory(name: string, kind: Category["kind"] = "fixed") {
  const result = await createCategory(db, { name: `${TEST_PREFIX} ${name}`, kind, ...look });
  if (!result.ok) throw new Error(result.error);
  return result.category;
}

async function find(id: string) {
  const { active, archived } = await listCategories(db);
  return [...active, ...archived].find((c) => c.id === id);
}

describe("creating a Category", () => {
  it("adds it to the active list with its Kind", async () => {
    const result = await createCategory(db, { name: `${TEST_PREFIX} Pets`, kind: "variable", ...look });
    expect(result.ok).toBe(true);

    const { active } = await listCategories(db);
    expect(active).toContainEqual(
      expect.objectContaining({ name: `${TEST_PREFIX} Pets`, kind: "variable", isCardBill: false, ...look }),
    );
  });

  it("rejects an empty name", async () => {
    expect(await createCategory(db, { name: "   ", kind: "fixed", ...look })).toEqual({
      ok: false,
      error: "Informe um nome para a categoria.",
    });
  });

  it("rejects a name already in use, ignoring case and spaces", async () => {
    expect(await createCategory(db, { name: " mercado ", kind: "variable", ...look })).toEqual({
      ok: false,
      error: "Já existe uma categoria ativa com esse nome.",
    });
  });
});

describe("editing a Category", () => {
  it("renames it", async () => {
    const lazer = await aTestCategory("Lazer");
    const result = await updateCategory(db, lazer.id, {
      name: `${TEST_PREFIX} Lazer e viagens`,
      kind: lazer.kind,
      ...look,
    });
    expect(result.ok).toBe(true);
    expect((await find(lazer.id))?.name).toBe(`${TEST_PREFIX} Lazer e viagens`);
  });

  it("changes its Kind", async () => {
    const assinaturas = await aTestCategory("Assinaturas", "fixed");
    await updateCategory(db, assinaturas.id, { name: assinaturas.name, kind: "variable", ...look });
    expect((await find(assinaturas.id))?.kind).toBe("variable");
  });

  it("rejects renaming to a name in use", async () => {
    const category = await aTestCategory("Renomear");
    expect(await updateCategory(db, category.id, { name: "MERCADO", kind: "fixed", ...look })).toEqual({
      ok: false,
      error: "Já existe uma categoria ativa com esse nome.",
    });
  });
});

describe("colour and icon", () => {
  it("saves the ones chosen when creating", async () => {
    const result = await createCategory(db, {
      name: `${TEST_PREFIX} Pets colorido`,
      kind: "variable",
      color: "orange",
      icon: "paw-print",
    });
    if (!result.ok) throw new Error(result.error);
    expect(await find(result.category.id)).toMatchObject({ color: "orange", icon: "paw-print" });
  });

  it("changes them when editing", async () => {
    const lazer = await aTestCategory("Lazer roxo", "variable");
    await updateCategory(db, lazer.id, { ...lazer, color: "purple", icon: "party-popper" });
    expect(await find(lazer.id)).toMatchObject({ color: "purple", icon: "party-popper" });
  });

  it("rejects a colour or icon outside the fixed sets", async () => {
    const name = `${TEST_PREFIX} Fora`;
    expect(
      await createCategory(db, { name, kind: "fixed", icon: "tag", color: "chartreuse" as "red" }),
    ).toEqual({ ok: false, error: "Escolha uma cor." });
    expect(
      await createCategory(db, { name, kind: "fixed", color: "red", icon: "rocket" as "tag" }),
    ).toEqual({ ok: false, error: "Escolha um ícone." });
  });
});

describe("archiving and restoring", () => {
  it("moves an archived Category to the archived list", async () => {
    const educacao = await aTestCategory("Educação");
    expect((await archiveCategory(db, educacao.id)).ok).toBe(true);

    const { active, archived } = await listCategories(db);
    expect(active.map((c) => c.id)).not.toContain(educacao.id);
    expect(archived.map((c) => c.id)).toContain(educacao.id);
  });

  it("restores it as active with its previous Kind", async () => {
    const educacao = await aTestCategory("Educação restaurada", "fixed");
    await archiveCategory(db, educacao.id);

    expect((await restoreCategory(db, educacao.id)).ok).toBe(true);
    expect(await find(educacao.id)).toMatchObject({ archivedAt: null, kind: "fixed", ...look });
  });

  it("refuses to restore into a name clash", async () => {
    const old = await aTestCategory("Conflito");
    await archiveCategory(db, old.id);
    await aTestCategory("Conflito");

    expect(await restoreCategory(db, old.id)).toEqual({
      ok: false,
      error: "Já existe uma categoria ativa com esse nome. Renomeie-a antes de restaurar esta.",
    });
  });
});

describe("the Card bill Category", () => {
  const protectedMessage =
    "A categoria do cartão de crédito não pode ser arquivada nem mudar de tipo.";

  async function cardBill() {
    const { active } = await listCategories(db);
    return active.find((c) => c.isCardBill)!;
  }

  it("cannot be archived", async () => {
    expect(await archiveCategory(db, (await cardBill()).id)).toEqual({
      ok: false,
      error: protectedMessage,
    });
  });

  it("cannot change Kind", async () => {
    const card = await cardBill();
    expect(await updateCategory(db, card.id, { name: card.name, kind: "fixed", ...look })).toEqual({
      ok: false,
      error: protectedMessage,
    });
  });
});

describe("when the database refuses for another reason", () => {
  const unexpected = { ok: false, error: "Algo deu errado. Tente novamente." };

  it("tells someone who isn't a Partner that it failed, without crashing", async () => {
    const stranger = await signedInClient("stranger");
    expect(
      await createCategory(stranger, { name: `${TEST_PREFIX} Intruso`, kind: "fixed", ...look }),
    ).toEqual(unexpected);
  });

  it("tells a Partner that it failed when the Category no longer exists", async () => {
    const missing = "00000000-0000-4000-8000-000000000999";
    expect(await archiveCategory(db, missing)).toEqual(unexpected);
    expect(await updateCategory(db, missing, { name: `${TEST_PREFIX} X`, kind: "fixed", ...look })).toEqual(
      unexpected,
    );
  });
});
