"use client";

import { Scale } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { AmountInput, type AmountValue, amountText } from "@/components/amount-input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type CalendarDate, today } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import { type Centavos, formatBRL } from "@/lib/money/money";
import { type AdjustmentField, adjustmentFrom } from "@/lib/reserves/reserves";

import { recordAdjustmentAction } from "../actions";

type Failure = { error: string; field?: AdjustmentField };

/** How a Balance adjustment reads: "+R$ 32,17 de rendimento" or "−R$ 12,00 de perda". */
function describeAdjustment(amount: Centavos) {
  return amount > 0
    ? `+${formatBRL(amount)} de rendimento`
    : `−${formatBRL(-amount)} de perda`;
}

/**
 * "Ajustar saldo": a Partner types the real balance they see at the bank, and
 * the app shows and stores the difference as a yield or a loss.
 */
export function AdjustBalance({
  reserveId,
  balance,
  openingDate,
}: {
  reserveId: string;
  balance: Centavos;
  openingDate: CalendarDate;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button>
            <Scale />
            Ajustar saldo
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajustar saldo</DialogTitle>
          <DialogDescription>
            Informe o saldo que aparece no banco. A diferença fica registrada como rendimento ou
            perda, sem passar pela conta do casal.
          </DialogDescription>
        </DialogHeader>
        {/* Remounted on each open so it starts on the current balance and today. */}
        {open && (
          <AdjustForm
            reserveId={reserveId}
            balance={balance}
            openingDate={openingDate}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AdjustForm({
  reserveId,
  balance,
  openingDate,
  onDone,
}: {
  reserveId: string;
  balance: Centavos;
  openingDate: CalendarDate;
  onDone: () => void;
}) {
  const id = useId();
  const [realBalance, setRealBalance] = useState<AmountValue>(balance);
  const [day] = useState(() => today());
  const [date, setDate] = useState<string>(day);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, startTransition] = useTransition();
  const adjustment = realBalance === null ? null : adjustmentFrom(realBalance, balance);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      try {
        const result = await recordAdjustmentAction(reserveId, {
          realBalance: amountText(realBalance),
          date,
        });
        if (!result.ok) {
          setFailure(result);
          return;
        }
        toast.success("Saldo ajustado");
        onDone();
      } catch {
        setFailure({ error: messages.offline });
      }
    });
  };

  const errorFor = (field?: AdjustmentField) =>
    failure && failure.field === field ? <FieldError>{failure.error}</FieldError> : null;

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={failure?.field === "realBalance" || undefined}>
          <FieldLabel htmlFor={`${id}-real`}>Saldo no banco</FieldLabel>
          <AmountInput
            id={`${id}-real`}
            autoFocus
            className="h-12 text-2xl"
            value={realBalance}
            onValueChange={setRealBalance}
            onPasteError={(error) => setFailure({ error, field: "realBalance" })}
            aria-invalid={failure?.field === "realBalance" || undefined}
          />
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {adjustment ? (
              <span className={adjustment.direction === "yield" ? "text-income" : undefined}>
                {describeAdjustment(adjustment.amount)}
              </span>
            ) : (
              `Igual ao saldo atual, ${formatBRL(balance)}.`
            )}
          </p>
          {errorFor("realBalance")}
        </Field>
        <Field data-invalid={failure?.field === "date" || undefined}>
          <FieldLabel htmlFor={`${id}-date`}>Data</FieldLabel>
          <Input
            id={`${id}-date`}
            type="date"
            min={openingDate}
            max={day}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={failure?.field === "date" || undefined}
          />
          {errorFor("date")}
        </Field>
        {failure && !failure.field && <FieldError>{failure.error}</FieldError>}
      </FieldGroup>
      <DialogFooter className="mt-6">
        <Button type="submit" disabled={pending || !adjustment}>
          Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}
