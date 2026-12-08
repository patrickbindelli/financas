"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useId } from "react";

import { PeriodTotals } from "@/components/period-totals";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { type CalendarDate, formatDate, formatPeriod, type Period } from "@/lib/dates/dates";
import { formatBRL } from "@/lib/money/money";
import { describeTransaction, matchesSearch } from "@/lib/transactions/display";
import type { Earner, Totals, Transaction } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

/** URL value for a Period: `aaaa-mm`. */
const periodParam = (period: Period) => period.slice(0, 7);

/**
 * One Period's totals and Transactions. Filters live in the URL (`categoria`,
 * `ganhador`, `busca`) and apply in the browser; the totals are always the
 * whole Period's.
 */
export function PeriodBrowser({
  period,
  previous,
  next,
  totals,
  transactions,
  categories,
  earners,
}: {
  period: Period;
  previous: Period | null;
  next: Period | null;
  totals: Totals;
  transactions: Transaction[];
  categories: { id: string; name: string }[];
  earners: Earner[];
}) {
  const id = useId();
  const params = useSearchParams();
  const category = params.get("categoria") ?? "";
  const earner = params.get("ganhador") ?? "";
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
    updated.set("periodo", periodParam(target));
    return `/transacoes?${updated}`;
  };

  const shown = transactions.filter(
    (t) =>
      (!category || t.category?.id === category) &&
      (!earner || t.earner?.id === earner) &&
      matchesSearch(t, search),
  );
  const days = groupByDate(shown);

  return (
    <div className="flex flex-col gap-6">
      <section
        aria-labelledby={`${id}-period`}
        className="flex flex-col gap-4 rounded-xl p-4 ring-1 ring-foreground/10"
      >
        <div className="flex items-center justify-between gap-2">
          <PeriodArrow label="Período anterior" href={previous && hrefFor(previous)}>
            <ChevronLeft />
          </PeriodArrow>
          <h2 id={`${id}-period`} className="text-lg font-semibold">
            {formatPeriod(period)}
          </h2>
          <PeriodArrow label="Próximo período" href={next && hrefFor(next)}>
            <ChevronRight />
          </PeriodArrow>
        </div>
        <PeriodTotals totals={totals} />
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-earner`}>Quem recebeu</Label>
          <NativeSelect
            id={`${id}-earner`}
            value={earner}
            onChange={(e) => setFilter("ganhador", e.target.value)}
          >
            <option value="">Todos</option>
            {earners.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1">
          <Label htmlFor={`${id}-search`}>Buscar</Label>
          <Input
            id={`${id}-search`}
            type="search"
            autoComplete="off"
            defaultValue={search}
            onChange={(e) => setFilter("busca", e.target.value)}
          />
        </div>
      </div>

      {days.length === 0 ? (
        <p className="text-muted-foreground">
          {transactions.length === 0
            ? "Nenhuma transação neste período."
            : "Nenhuma transação encontrada com esses filtros."}
        </p>
      ) : (
        days.map(([date, items]) => <Day key={date} date={date} transactions={items} />)
      )}
    </div>
  );
}

function PeriodArrow({
  label,
  href,
  children,
}: {
  label: string;
  href: string | null;
  children: React.ReactNode;
}) {
  if (!href) {
    return (
      <Button variant="ghost" size="icon" aria-label={label} disabled>
        {children}
      </Button>
    );
  }
  return (
    <Link href={href} aria-label={label} className={buttonVariants({ variant: "ghost", size: "icon" })}>
      {children}
    </Link>
  );
}

/** Transactions arrive newest first; keep that order within and across dates. */
function groupByDate(transactions: Transaction[]) {
  const days = new Map<CalendarDate, Transaction[]>();
  for (const t of transactions) {
    days.set(t.date, [...(days.get(t.date) ?? []), t]);
  }
  return [...days];
}

function Day({ date, transactions }: { date: CalendarDate; transactions: Transaction[] }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1">
      <h3 id={id} className="text-sm font-medium text-muted-foreground">
        {formatDate(date)}
      </h3>
      <ul className="flex flex-col divide-y rounded-xl ring-1 ring-foreground/10">
        {transactions.map((t) => (
          <li key={t.id}>
            <TransactionRow transaction={t} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function TransactionRow({ transaction: t }: { transaction: Transaction }) {
  const isIncome = t.kind === "income";
  const isRefund = t.kind === "expense" && t.amount < 0;
  const detail = isIncome
    ? `Receita · ${t.earner?.name ?? ""}`
    : t.category && (t.category.archived ? `${t.category.name} (arquivada)` : t.category.name);

  return (
    <Link
      href={`/transacoes/${t.id}`}
      className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-muted/50"
    >
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{describeTransaction(t)}</span>
        <span className="truncate text-xs text-muted-foreground">
          {detail}
          {isRefund && " · Estorno"}
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 font-medium tabular-nums",
          isIncome && "text-emerald-600 dark:text-emerald-400",
        )}
      >
        {isIncome ? `+${formatBRL(t.amount)}` : formatBRL(t.amount)}
      </span>
    </Link>
  );
}
