import type { Period } from "@/lib/dates/dates";
import type { Centavos } from "@/lib/money/money";
import type { Budget, PlannedItem } from "@/lib/plan/plan";
import type { TransactionKind } from "@/lib/transactions/transactions";

/**
 * What the form opens with: a Reserve card's "Guardar" or "Resgatar", a
 * Planned item's "Registrar", or a Budget's "Lançar". A Category or Reserve that is no longer active
 * is left out, and the form asks for one.
 */
export type DraftPreset = {
  kind: TransactionKind;
  reserveId?: string;
  amount?: Centavos;
  description?: string;
  categoryId?: string;
  earnerId?: string;
  /** The Period to file it in, when it isn't the date's. */
  period?: Period;
  /** The Planned item the saved Transaction fulfils. */
  plannedItemId?: string;
};

/**
 * `?reserva=<id>&tipo=guardar|resgatar`, as the Reserve cards link to
 * `/adicionar` and `/transacoes?novo=1`. Anything else presets nothing.
 */
export function presetFrom(
  reserva: string | string[] | null | undefined,
  tipo: string | string[] | null | undefined,
): DraftPreset | undefined {
  if (typeof reserva !== "string" || reserva === "") return undefined;
  return { kind: tipo === "resgatar" ? "withdrawal" : "contribution", reserveId: reserva };
}

/** The query string for a Reserve card's shortcut. */
export function presetQuery(reserveId: string, kind: "contribution" | "withdrawal") {
  return new URLSearchParams({
    reserva: reserveId,
    tipo: kind === "withdrawal" ? "resgatar" : "guardar",
  }).toString();
}

const KIND_OF_ITEM = { income: "income", bill: "expense", contribution: "contribution" } as const;

/**
 * "Registrar" on a pending Planned item: its kind, amount and name, and its
 * Earner, Category or Reserve. The date stays today; the Period is the item's,
 * so the saved Transaction can fulfil it.
 */
export function planPreset(item: PlannedItem): DraftPreset {
  return {
    kind: KIND_OF_ITEM[item.kind],
    amount: item.amount,
    description: item.name ?? undefined,
    earnerId: item.earnerId ?? undefined,
    categoryId: item.categoryId ?? undefined,
    reserveId: item.reserveId ?? undefined,
    period: item.period,
    plannedItemId: item.id,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * `?plano=<id>`, as "Registrar" links to `/adicionar` and `/transacoes?novo=1`.
 * Anything that isn't an id, such as a cut-off link, is ignored.
 */
export function plannedItemFrom(plano: string | string[] | null | undefined): string | undefined {
  return typeof plano === "string" && UUID.test(plano) ? plano : undefined;
}

/**
 * `?orcamento=<id>`, as a Budget's "Lançar" links to `/adicionar` and
 * `/transacoes?novo=1`. Anything that isn't an id is ignored.
 */
export function budgetFrom(orcamento: string | string[] | null | undefined): string | undefined {
  return typeof orcamento === "string" && UUID.test(orcamento) ? orcamento : undefined;
}

/**
 * "Lançar" on a Budget: an Expense in its Category, counting toward its
 * Period. The date stays today, with no amount or description. The Expense
 * isn't linked to the Budget: it spends it by its Category and Period.
 */
export function budgetPreset(budget: Pick<Budget, "categoryId" | "period">): DraftPreset {
  return { kind: "expense", categoryId: budget.categoryId, period: budget.period };
}
