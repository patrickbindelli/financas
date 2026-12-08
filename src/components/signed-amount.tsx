import { type Centavos, formatBRL } from "@/lib/money/money";
import { cn } from "@/lib/utils";

/**
 * An amount coloured by what it means:
 * - `income`: green with "+".
 * - `expense`: the normal text colour; a refund (negative) is money coming
 *   back, green with "+" and marked "Estorno".
 * - `balance`: a Leftover or Expected balance, red only when negative.
 * - `plain`: no colour, as for a sum of Expenses.
 */
export function SignedAmount({
  amount,
  kind,
  className,
}: {
  amount: Centavos;
  kind: "income" | "expense" | "balance" | "plain";
  className?: string;
}) {
  const refund = kind === "expense" && amount < 0;
  const comingIn = kind === "income" || refund;
  return (
    <span
      className={cn(
        "tabular-nums whitespace-nowrap",
        comingIn && "text-income",
        kind === "balance" && amount < 0 && "text-destructive",
        className,
      )}
    >
      {refund && (
        <span className="mr-1.5 rounded bg-income/15 px-1 py-0.5 align-middle text-[0.7em] font-medium">
          Estorno
        </span>
      )}
      {comingIn ? `+ ${formatBRL(Math.abs(amount))}` : formatBRL(amount)}
    </span>
  );
}
