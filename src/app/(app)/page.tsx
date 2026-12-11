import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense, useId } from "react";

import { ReserveChip } from "@/components/category-chip";
import { PeriodTotals } from "@/components/period-totals";
import { SignedAmount } from "@/components/signed-amount";
import { SpendingByCategory } from "@/components/spending-by-category";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatPeriod, type Period, periodOf, today } from "@/lib/dates/dates";
import { sum } from "@/lib/money/money";
import {
  getExpectedBalance,
  getOpeningBalance,
  type OpeningBalance,
} from "@/lib/opening-balance/opening-balance";
import { listBudgets, listPlan, projectedLeftover } from "@/lib/plan/plan";
import { listReserves, type Reserve } from "@/lib/reserves/reserves";
import { withPartner } from "@/db/with-partner";
import { loadCashWindows } from "@/lib/cash-windows/load";
import { groupByDay } from "@/lib/transactions/display";
import {
  getSpendingByCategory,
  getTotals,
  listPartners,
  listPeriod,
  type Partner,
  type SpendingCategory,
  type Totals,
  type Transaction,
} from "@/lib/transactions/transactions";

import { ExpectedBalanceInfo } from "./_opening-balance/expected-balance-info";
import { OpeningBalanceSetup } from "./_opening-balance/opening-balance-setup";
import { CashWindowCard } from "./plano/cash-windows";
import { RecentTimeline } from "./transacoes/timeline";

/** How many of the Current Period's Transactions home shows. */
const LATEST = 8;

export default function Home() {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8">
      <h1 className="text-2xl font-semibold">Início</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando…</p>}>
        <Summary />
      </Suspense>
    </main>
  );
}

async function Summary() {
  return withPartner(async (db) => {
    const [opening, expected] = await Promise.all([
      getOpeningBalance(db),
      getExpectedBalance(db),
    ]);
    if (!opening || expected === null) return <OpeningBalanceSetup today={today()} />;

    // One reading of the clock, so the date and its Period can't disagree.
    const date = today();
    const period = periodOf(date);
    const [totals, spending, transactions, partners, reserves, plan, budgets] = await Promise.all([
      getTotals(db, period),
      getSpendingByCategory(db, period),
      listPeriod(db, period),
      listPartners(db),
      listReserves(db),
      listPlan(db, period),
      listBudgets(db, period),
    ]);
    // Shown once the Current Period has a Plan: Planned items or Budgets.
    const projected =
      plan.length > 0 || budgets.length > 0
        ? projectedLeftover(totals.leftover, plan, budgets)
        : null;
    const windows = await loadCashWindows(db, {
      today: date,
      current: period,
      expectedBalance: expected,
      currentItems: plan,
    });

    return (
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <div className="flex flex-col gap-6">
          <ExpectedBalance amount={expected} opening={opening} />
          <PeriodSummary period={period} totals={totals} projected={projected} spending={spending} />
          {windows && <CashWindowCard result={windows} today={date} />}
          {reserves.active.length > 0 && <ReservesCard reserves={reserves.active} />}
        </div>
        <LatestTransactions transactions={transactions} partners={partners} />
      </div>
    );
  });
}

function ExpectedBalance({ amount, opening }: { amount: number; opening: OpeningBalance }) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id}>
      <CardHeader>
        <div className="flex items-center gap-1">
          <CardTitle id={id} className="text-sm font-normal text-muted-foreground">
            Saldo esperado
          </CardTitle>
          <ExpectedBalanceInfo opening={opening} today={today()} />
        </div>
      </CardHeader>
      <CardContent>
        <p aria-labelledby={id} className="text-3xl font-semibold">
          <SignedAmount amount={amount} kind="balance" />
        </p>
      </CardContent>
    </Card>
  );
}

function PeriodSummary({
  period,
  totals,
  projected,
  spending,
}: {
  period: Period;
  totals: Totals;
  /** The Projected leftover, or null while the Period has no Plan. */
  projected: number | null;
  spending: { category: SpendingCategory; amount: number }[];
}) {
  const id = useId();
  const projectedId = useId();
  return (
    <Card role="region" aria-labelledby={id}>
      <CardHeader>
        <CardTitle id={id}>{formatPeriod(period)}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <PeriodTotals totals={totals} />
        {projected !== null && (
          <div className="flex items-center justify-between gap-3 border-t pt-3">
            <div className="flex flex-col gap-0.5">
              <span id={projectedId} className="text-xs text-muted-foreground">
                Sobra prevista
              </span>
              <span aria-labelledby={projectedId} className="font-semibold">
                <SignedAmount amount={projected} kind="balance" />
              </span>
            </div>
            <Link href="/plano" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Ver o plano
              <ArrowRight />
            </Link>
          </div>
        )}
        <SpendingByCategory rows={spending} variant="folded" />
      </CardContent>
    </Card>
  );
}

/** Each active Reserve with its balance, and their total. Shown once one exists. */
function ReservesCard({ reserves }: { reserves: Reserve[] }) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id}>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle id={id}>Reservas</CardTitle>
        <Link href="/reservas" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Ver em Reservas
          <ArrowRight />
        </Link>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <ul className="flex flex-col gap-2">
          {reserves.map((reserve) => (
            <li key={reserve.id} className="flex items-center justify-between gap-3">
              <ReserveChip reserve={reserve} />
              <SignedAmount amount={reserve.balance} kind="plain" className="text-sm" />
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-3 border-t pt-2 text-sm font-medium">
          <span>Total</span>
          <SignedAmount amount={sum(reserves.map((r) => r.balance))} kind="plain" />
        </div>
      </CardContent>
    </Card>
  );
}

function LatestTransactions({
  transactions,
  partners,
}: {
  transactions: Transaction[];
  partners: Partner[];
}) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id}>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle id={id}>Últimas transações</CardTitle>
        <Link
          href="/transacoes"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          Ver em Transações
          <ArrowRight />
        </Link>
      </CardHeader>
      <CardContent>
        {transactions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nada lançado neste período ainda. Use “Adicionar” para lançar a primeira transação.
          </p>
        ) : (
          <RecentTimeline days={groupByDay(transactions.slice(0, LATEST))} partners={partners} />
        )}
      </CardContent>
    </Card>
  );
}
