"use client";

import { useId, useState, useTransition } from "react";

import { AmountInput, type AmountValue, amountText } from "@/components/amount-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { CalendarDate } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import type { OpeningBalance } from "@/lib/opening-balance/opening-balance";

import { saveOpeningBalanceAction } from "./actions";

type Failure = { error: string; field?: string };

/** Sets the Opening balance, or changes it when `initial` is given. */
export function OpeningBalanceForm({
  initial,
  today,
  onSaved,
}: {
  initial?: OpeningBalance | null;
  today: CalendarDate;
  onSaved?: () => void;
}) {
  const id = useId();
  const [amount, setAmount] = useState<AmountValue>(initial ? Math.abs(initial.amount) : null);
  const [negative, setNegative] = useState((initial?.amount ?? 0) < 0);
  const [date, setDate] = useState(initial?.date ?? today);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, startTransition] = useTransition();

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      try {
        const result = await saveOpeningBalanceAction({ amount: amountText(amount), negative, date });
        if (result.ok) {
          setFailure(null);
          onSaved?.();
        } else {
          setFailure(result);
        }
      } catch {
        setFailure({ error: messages.offline });
      }
    });
  };

  const errorFor = (field?: string) =>
    failure && failure.field === field ? <FieldError>{failure.error}</FieldError> : null;

  return (
    <form aria-labelledby={`${id}-title`} onSubmit={save} noValidate>
      <h2 id={`${id}-title`} className="sr-only">
        Saldo inicial
      </h2>
      <FieldGroup>
        <Field data-invalid={failure?.field === "amount" || undefined}>
          <FieldLabel htmlFor={`${id}-amount`}>Valor</FieldLabel>
          <AmountInput
            id={`${id}-amount`}
            className="h-8"
            value={amount}
            onValueChange={setAmount}
            onPasteError={(error) => setFailure({ error, field: "amount" })}
            negative={negative}
            aria-invalid={failure?.field === "amount" || undefined}
          />
          {errorFor("amount")}
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={negative}
            onChange={(e) => setNegative(e.target.checked)}
            className="size-4 accent-primary"
          />
          Saldo negativo
        </label>
        <Field data-invalid={failure?.field === "date" || undefined}>
          <FieldLabel htmlFor={`${id}-date`}>Data</FieldLabel>
          <Input
            id={`${id}-date`}
            type="date"
            max={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={failure?.field === "date" || undefined}
          />
          {errorFor("date")}
        </Field>
        {failure && !failure.field && <FieldError>{failure.error}</FieldError>}
        <Button type="submit" disabled={pending}>
          Salvar
        </Button>
      </FieldGroup>
    </form>
  );
}
