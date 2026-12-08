import { Suspense } from "react";

import { listCategories } from "@/lib/categories/categories";
import {
  currentPeriod,
  type Period,
  periodOf,
  shiftPeriod,
  today,
} from "@/lib/dates/dates";
import { getOpeningBalance } from "@/lib/opening-balance/opening-balance";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getSpendingByCategory,
  getTotals,
  listPartners,
  listPeriod,
} from "@/lib/transactions/transactions";

import { OpeningBalanceSetup } from "../_opening-balance/opening-balance-setup";
import { loadFormOptions } from "../_transactions/options";
import { PeriodBrowser } from "./period-browser";

export default function TransactionsPage({ searchParams }: PageProps<"/transacoes">) {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8">
      <h1 className="text-2xl font-semibold">Transações</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando…</p>}>
        <PeriodView searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

/** `?periodo=aaaa-mm` as a Period, or null when it isn't one. */
function parsePeriod(value: string | string[] | undefined): Period | null {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return null;
  return `${value}-01`;
}

async function PeriodView({
  searchParams,
}: {
  searchParams: PageProps<"/transacoes">["searchParams"];
}) {
  const { periodo } = await searchParams;
  const db = await createSupabaseServerClient();
  const opening = await getOpeningBalance(db);
  if (!opening) return <OpeningBalanceSetup today={today()} />;

  // Browsable: from the Opening balance's Period to the one after the current.
  const first = periodOf(opening.date);
  const last = shiftPeriod(currentPeriod(), 1);
  const asked = parsePeriod(periodo) ?? currentPeriod();
  const period = asked < first ? first : asked > last ? last : asked;

  const [transactions, totals, spending, categories, partners, options] = await Promise.all([
    listPeriod(db, period),
    getTotals(db, period),
    getSpendingByCategory(db, period),
    listCategories(db),
    listPartners(db),
    loadFormOptions(db),
  ]);
  // Every Transaction comes after the Opening balance, so options exist when it does.
  if (!options) return <OpeningBalanceSetup today={today()} />;

  return (
    <PeriodBrowser
      period={period}
      previous={period > first ? shiftPeriod(period, -1) : null}
      next={period < last ? shiftPeriod(period, 1) : null}
      totals={totals}
      spending={spending}
      transactions={transactions}
      categories={[...categories.active, ...categories.archived].map((c) => ({
        id: c.id,
        name: c.archivedAt ? `${c.name} (arquivada)` : c.name,
      }))}
      partners={partners}
      options={options}
    />
  );
}
