import { useId } from "react";

import { SignedAmount } from "@/components/signed-amount";
import type { Totals } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

/** A Period's Income, Expenses and Leftover. Each amount is labelled by its name. */
export function PeriodTotals({ totals, className }: { totals: Totals; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-3 gap-2", className)}>
      <Total label="Receitas" amount={totals.income} kind="plain" />
      <Total label="Despesas" amount={totals.expenses} kind="plain" />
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
