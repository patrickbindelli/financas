"use client";

import type { TransactionKind } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

type Move = "contribution" | "withdrawal";

export const isMove = (kind: TransactionKind): kind is Move =>
  kind === "contribution" || kind === "withdrawal";

/**
 * Despesa / Receita / Reserva. "Reserva" keeps Guardar or Resgatar if one is
 * already chosen, and starts on Guardar otherwise.
 */
export function KindChoice({
  name,
  value,
  onChange,
  compact = false,
}: {
  name: string;
  value: TransactionKind;
  onChange: (kind: TransactionKind) => void;
  compact?: boolean;
}) {
  return (
    <Segmented
      legend="Tipo"
      name={name}
      compact={compact}
      value={isMove(value) ? "reserve" : value}
      onChange={(group) =>
        onChange(group === "reserve" ? (isMove(value) ? value : "contribution") : group)
      }
      options={[
        ["expense", "Despesa"],
        ["income", "Receita"],
        ["reserve", "Reserva"],
      ]}
    />
  );
}

/** Guardar (a Contribution) or Resgatar (a Withdrawal). */
export function MoveChoice({
  name,
  value,
  onChange,
  compact = false,
}: {
  name: string;
  value: Move;
  onChange: (kind: Move) => void;
  compact?: boolean;
}) {
  return (
    <Segmented
      legend="Movimento"
      name={name}
      compact={compact}
      value={value}
      onChange={onChange}
      options={[
        ["contribution", "Guardar"],
        ["withdrawal", "Resgatar"],
      ]}
    />
  );
}

function Segmented<V extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  compact,
}: {
  legend: string;
  name: string;
  value: V;
  onChange: (value: V) => void;
  options: readonly (readonly [V, string])[];
  compact: boolean;
}) {
  return (
    <fieldset
      className={cn(
        "rounded-lg bg-muted",
        compact ? "flex h-9 p-0.5" : "grid p-1",
        !compact && (options.length === 3 ? "grid-cols-3" : "grid-cols-2"),
      )}
    >
      <legend className="sr-only">{legend}</legend>
      {options.map(([option, label]) => (
        <label
          key={option}
          className={cn(
            "relative flex cursor-pointer items-center rounded-md text-sm font-medium text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
            compact ? "px-2.5" : "h-9 justify-center",
            value === option && "bg-background text-foreground shadow-sm",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
            className="absolute inset-0 cursor-pointer appearance-none rounded-md outline-none"
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
