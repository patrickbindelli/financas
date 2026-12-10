import type { DifferenceTone } from "@/lib/plan/plan";
import { type Centavos, formatBRL } from "@/lib/money/money";
import { cn } from "@/lib/utils";

const TONE: Record<DifferenceTone, string> = {
  done: "text-done",
  late: "text-late",
  neutral: "",
};

/**
 * A Difference against the Plan, banking-app style: "+R$ 10,00" or
 * "−R$ 32,00", signed by its effect on the Leftover, in the tone
 * `differenceTone` gives. A zero Difference shows nothing.
 */
export function Difference({
  value,
  tone,
  className,
}: {
  value: Centavos;
  tone: DifferenceTone;
  className?: string;
}) {
  if (value === 0) return null;
  return (
    <span className={cn("tabular-nums whitespace-nowrap", TONE[tone], className)}>
      <span className="sr-only">Diferença de </span>
      {value > 0 ? "+" : "−"}
      {formatBRL(Math.abs(value))}
    </span>
  );
}
