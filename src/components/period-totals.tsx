import { useId } from "react";

import { formatBRL } from "@/lib/money/money";
import type { Totals } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

/** A Period's Income, Expenses and Leftover. Each amount is labelled by its name. */
export function PeriodTotals({ totals }: { totals: Totals }) {
  return (
    <dl className="grid grid-cols-3 gap-2">
      <Total label="Receitas" amount={totals.income} />
      <Total label="Despesas" amount={totals.expenses} />
      <Total
        label="Sobra"
        amount={totals.leftover}
        className={totals.leftover < 0 ? "text-destructive" : undefined}
      />
    </dl>
  );
}

function Total({
  label,
  amount,
  className,
}: {
  label: string;
  amount: number;
  className?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <dt id={id} className="text-xs text-muted-foreground">
        {label}
      </dt>
      <dd
        aria-labelledby={id}
        className={cn("font-medium tabular-nums text-sm sm:text-base", className)}
      >
        {formatBRL(amount)}
      </dd>
    </div>
  );
}
