import { Suspense, useId } from "react";

import { PeriodTotals } from "@/components/period-totals";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { currentPeriod, formatDate, formatPeriod, today } from "@/lib/dates/dates";
import { formatBRL } from "@/lib/money/money";
import {
  getExpectedBalance,
  getOpeningBalance,
  type OpeningBalance,
} from "@/lib/opening-balance/opening-balance";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTotals } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

import { AddTransactionButton } from "./_transactions/add-transaction-button";
import { OpeningBalanceDialog } from "./_opening-balance/opening-balance-dialog";
import { OpeningBalanceSetup } from "./_opening-balance/opening-balance-setup";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-6">
      <h1 className="text-2xl font-semibold">Início</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando…</p>}>
        <Summary />
      </Suspense>
    </main>
  );
}

async function Summary() {
  const db = await createSupabaseServerClient();
  const [opening, expected] = await Promise.all([
    getOpeningBalance(db),
    getExpectedBalance(db),
  ]);
  if (!opening || expected === null) return <OpeningBalanceSetup today={today()} />;

  const period = currentPeriod();
  const totals = await getTotals(db, period);

  return (
    <>
      <ExpectedBalance amount={expected} opening={opening} />
      <PeriodSummary period={period} totals={totals} />
      <AddTransactionButton className={cn(buttonVariants({ size: "lg" }), "h-12 text-base")} />
    </>
  );
}

function ExpectedBalance({ amount, opening }: { amount: number; opening: OpeningBalance }) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id}>
      <CardHeader>
        <CardTitle id={id} className="text-sm font-normal text-muted-foreground">
          Saldo esperado
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <p
          aria-labelledby={id}
          className={cn("text-3xl font-semibold tabular-nums", amount < 0 && "text-destructive")}
        >
          {formatBRL(amount)}
        </p>
        <p className="text-sm text-muted-foreground">
          Compare com o saldo do banco. Se for diferente, falta lançar alguma transação.
        </p>
        <p className="text-xs text-muted-foreground">
          Desde o saldo inicial de {formatBRL(opening.amount)} em {formatDate(opening.date)}.{" "}
          <OpeningBalanceDialog initial={opening} today={today()} />
        </p>
      </CardContent>
    </Card>
  );
}

function PeriodSummary({
  period,
  totals,
}: {
  period: string;
  totals: Awaited<ReturnType<typeof getTotals>>;
}) {
  const id = useId();
  return (
    <Card role="region" aria-labelledby={id}>
      <CardHeader>
        <CardTitle id={id}>{formatPeriod(period)}</CardTitle>
      </CardHeader>
      <CardContent>
        <PeriodTotals totals={totals} />
      </CardContent>
    </Card>
  );
}
