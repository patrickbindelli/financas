import type { Transaction } from "./transactions";

type Describable = Pick<Transaction, "description" | "category" | "earner">;

/** How a Transaction is listed: its description, or a fallback when it has none. */
export function describeTransaction(t: Describable): string {
  if (t.description) return t.description;
  if (t.category) return t.category.name;
  return `Receita de ${t.earner?.name ?? ""}`.trim();
}

/** Lowercase without accents, so "farmacia" finds "Farmácia". */
function fold(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Whether the search text appears in what is listed for the Transaction. */
export function matchesSearch(t: Describable, search: string): boolean {
  const query = fold(search.trim());
  return query === "" || fold(describeTransaction(t)).includes(query);
}
