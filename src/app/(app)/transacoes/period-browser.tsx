"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useId, useRef } from "react";

import { PeriodStepper, periodParam } from "@/components/period-stepper";
import { PeriodTotals } from "@/components/period-totals";
import { SpendingByCategory } from "@/components/spending-by-category";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { Period } from "@/lib/dates/dates";
import {
  type CategorySpending,
  groupByDay,
  matchesPartner,
  matchesSearch,
} from "@/lib/transactions/display";
import type {
  Partner,
  SpendingCategory,
  Totals,
  Transaction,
} from "@/lib/transactions/transactions";

import { type DraftPreset, presetFrom } from "../_transactions/preset";
import type { FormOptions } from "../_transactions/use-transaction-draft";
import { Timeline } from "./timeline";
import { TransactionEditor } from "./transaction-row";

/**
 * One Period's totals, spending by Category and Transactions. Filters live in
 * the URL (`categoria`, `quem`, `busca`) and apply in the browser; the totals
 * and spending are always the whole Period's.
 */
export function PeriodBrowser({
  period,
  previous,
  next,
  totals,
  spending,
  transactions,
  categories,
  partners,
  options,
  planPreset,
}: {
  period: Period;
  previous: Period | null;
  next: Period | null;
  totals: Totals;
  spending: CategorySpending<SpendingCategory>[];
  transactions: Transaction[];
  categories: { id: string; name: string }[];
  partners: Partner[];
  options: FormOptions;
  /**
   * A Planned item's "Registrar" (`?novo=1&plano=<id>`) or a Budget's "Lançar"
   * (`?novo=1&orcamento=<id>`), loaded on the server.
   */
  planPreset?: DraftPreset;
}) {
  const id = useId();
  const params = useSearchParams();
  const entryAmount = useRef<HTMLInputElement>(null);

  // "Adicionar" in the sidebar opens this page with `?novo=1`: focus the entry
  // row, then drop the parameter so a reload doesn't do it again. A Reserve
  // card's shortcut adds `reserva` and `tipo`, and a Planned item's
  // "Registrar" adds `plano` and a Budget's "Lançar" `orcamento`, which preset
  // the entry row.
  const focusEntry = params.get("novo") === "1";
  const preset = focusEntry
    ? (planPreset ?? presetFrom(params.get("reserva"), params.get("tipo")))
    : undefined;
  useEffect(() => {
    if (!focusEntry) return;
    entryAmount.current?.focus();
    const updated = new URLSearchParams(window.location.search);
    updated.delete("novo");
    updated.delete("reserva");
    updated.delete("tipo");
    updated.delete("plano");
    updated.delete("orcamento");
    const query = updated.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }, [focusEntry]);
  const category = params.get("categoria") ?? "";
  const partner = params.get("quem") ?? "";
  const search = params.get("busca") ?? "";

  const setFilter = (name: string, value: string) => {
    // From the live URL, not `params`: that is from the last render, and two
    // quick changes would otherwise undo each other.
    const updated = new URLSearchParams(window.location.search);
    if (value) updated.set(name, value);
    else updated.delete(name);
    // Filtering needs no new data from the server.
    window.history.replaceState(null, "", `?${updated}`);
  };

  const hrefFor = (target: Period) => {
    const updated = new URLSearchParams(params.toString());
    updated.delete("novo");
    updated.delete("reserva");
    updated.delete("tipo");
    updated.delete("plano");
    updated.delete("orcamento");
    updated.set("periodo", periodParam(target));
    return `/transacoes?${updated}`;
  };

  const shown = transactions.filter(
    (t) =>
      (!category || t.category?.id === category) &&
      (!partner || matchesPartner(t, partner)) &&
      matchesSearch(t, search),
  );
  const days = groupByDay(shown);

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby={`${id}-period`}
        className="flex flex-col gap-4 rounded-xl p-4 ring-1 ring-foreground/10 md:flex-row md:items-center md:justify-between md:gap-8"
      >
        <PeriodStepper
          period={period}
          headingId={`${id}-period`}
          previousHref={previous && hrefFor(previous)}
          nextHref={next && hrefFor(next)}
        />
        <PeriodTotals totals={totals} className="md:min-w-96" />
      </section>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <section
          aria-labelledby={`${id}-spending`}
          className="flex flex-col gap-3 rounded-xl p-4 ring-1 ring-foreground/10 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1"
        >
          <h2 id={`${id}-spending`} className="text-sm font-medium text-muted-foreground">
            Gastos por categoria
          </h2>
          <SpendingByCategory rows={spending} variant="expandable" />
        </section>

        <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1">
          <search aria-label="Filtrar" className="flex flex-wrap items-end gap-3">
            <div className="flex min-w-40 flex-1 flex-col gap-1.5 sm:flex-none">
              <Label htmlFor={`${id}-category`}>Categoria</Label>
              <NativeSelect
                id={`${id}-category`}
                value={category}
                onChange={(e) => setFilter("categoria", e.target.value)}
              >
                <option value="">Todas</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex min-w-32 flex-1 flex-col gap-1.5 sm:flex-none">
              <Label htmlFor={`${id}-partner`}>Quem</Label>
              <NativeSelect
                id={`${id}-partner`}
                value={partner}
                onChange={(e) => setFilter("quem", e.target.value)}
              >
                <option value="">Todos</option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex min-w-48 flex-1 flex-col gap-1.5">
              <Label htmlFor={`${id}-search`}>Buscar</Label>
              <Input
                id={`${id}-search`}
                type="search"
                autoComplete="off"
                defaultValue={search}
                onChange={(e) => setFilter("busca", e.target.value)}
              />
            </div>
          </search>

          <Timeline
            days={days}
            partners={partners}
            options={options}
            entry={<TransactionEditor options={options} preset={preset} amountRef={entryAmount} />}
          />
          {days.length === 0 && (
            <p className="text-muted-foreground">
              {transactions.length === 0
                ? "Nenhuma transação neste período."
                : "Nenhuma transação encontrada com esses filtros."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
