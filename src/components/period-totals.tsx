import { useId } from "react";

import { SignedAmount } from "@/components/signed-amount";
import type { Totals } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

/**
 * A Period's Income, Expenses and Leftover, with its net Contributions
 * ("Reservas") between Expenses and Leftover when they aren't zero. Each amount
 * is labelled by its name.
 */
export function PeriodTotals({ totals, className }: { totals: Totals; className?: string }) {
  const showReserves = totals.reserves !== 0;
  return (
    <dl className={cn("grid gap-2", showReserves ? "grid-cols-4" : "grid-cols-3", className)}>
      <Total label="Receitas" amount={totals.income} kind="plain" />
      <Total label="Despesas" amount={totals.expenses} kind="plain" />
      {showReserves && <Total label="Reservas" amount={totals.reserves} kind="plain" />}
      <Total label="Sobra" amount={totals.leftover} kind="balance" />
    </dl>
  );
}

function Total({
  label,
  amount,
  kind,
}: {
  label: string;
  amount: number;
  kind: "plain" | "balance";
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <dt id={id} className="text-xs text-muted-foreground">
        {label}
      </dt>
      <dd aria-labelledby={id} className="text-sm font-medium sm:text-base">
        <SignedAmount amount={amount} kind={kind} />
      </dd>
    </div>
  );
}
