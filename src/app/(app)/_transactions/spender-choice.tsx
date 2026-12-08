"use client";

import { WhoseAvatar } from "@/components/partner-avatar";
import type { Partner, Spender } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

import { COUPLE } from "./use-transaction-draft";

/**
 * "De quem": each Partner, or "Casal", with their avatars. `compact` shows the
 * avatars only, for a row; the names stay as their accessible labels.
 */
export function SpenderChoice({
  name,
  partners,
  value,
  onChange,
  compact = false,
}: {
  name: string;
  partners: Partner[];
  /** A Partner's id, or COUPLE. */
  value: string;
  onChange: (spenderId: string) => void;
  compact?: boolean;
}) {
  const choices = [
    ...partners.map((p) => ({ id: p.id, label: p.name, who: p as Spender })),
    { id: COUPLE, label: "Casal", who: "couple" as Spender },
  ];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={cn("mb-2 text-sm font-medium", compact && "sr-only")}>De quem</legend>
      <div className="flex flex-wrap gap-1.5">
        {choices.map((choice) => (
          <label
            key={choice.id || "couple"}
            title={choice.label}
            className={cn(
              "relative flex h-9 cursor-pointer items-center gap-2 rounded-full border text-sm has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
              compact ? "px-1" : "pr-3 pl-1",
              value === choice.id
                ? "border-foreground bg-muted font-medium"
                : "border-transparent text-muted-foreground opacity-60 hover:opacity-100",
            )}
          >
            <input
              type="radio"
              name={name}
              value={choice.id}
              checked={value === choice.id}
              onChange={() => onChange(choice.id)}
              aria-label={choice.label}
              className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none"
            />
            <span aria-hidden className="pointer-events-none flex">
              <WhoseAvatar who={choice.who} partners={partners} />
            </span>
            {!compact && <span aria-hidden>{choice.label}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
