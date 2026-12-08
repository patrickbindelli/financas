import { type Centavos, formatBRL } from "@/lib/money/money";
import { cn } from "@/lib/utils";

/**
 * An amount coloured by what it means:
 * - `income`: green with "+".
 * - `expense`: the normal text colour; a refund (negative) is money coming
 *   back, green with "+" and marked "Estorno".
 * - `contribution`: money moved into a Reserve, "−" in the normal text colour.
 * - `withdrawal`: money moved back from a Reserve, "+" in the normal text
 *   colour, never the Income green.
 * - `reserve`: a change seen from inside a Reserve, signed by its effect on
 *   the Reserve: "+" for money coming in, "−" for money leaving, in the normal
 *   text colour. With `adjustment`, a yield is green.
 * - `balance`: a Leftover or Expected balance, red only when negative.
 * - `plain`: no colour, as for a sum of Expenses.
 */
export function SignedAmount({
  amount,
  kind,
  adjustment = false,
  className,
}: {
  amount: Centavos;
  kind: "income" | "expense" | "contribution" | "withdrawal" | "reserve" | "balance" | "plain";
  /** For `reserve`: the amount is a Balance adjustment, so a yield is shown green. */
  adjustment?: boolean;
  className?: string;
}) {
  const refund = kind === "expense" && amount < 0;
  const comingIn =
    kind === "income" || refund || (kind === "reserve" && adjustment && amount > 0);
  const sign = (() => {
    if (kind === "income" || refund || kind === "withdrawal") return "+";
    if (kind === "contribution") return "−";
    if (kind === "reserve") return amount < 0 ? "−" : "+";
    return null;
  })();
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
      {sign ? `${sign} ${formatBRL(Math.abs(amount))}` : formatBRL(amount)}
    </span>
  );
}
