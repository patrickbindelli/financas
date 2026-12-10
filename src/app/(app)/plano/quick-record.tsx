"use client";

import { Check } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { AmountInput, type AmountValue, amountText } from "@/components/amount-input";
import { Button } from "@/components/ui/button";
import { FieldError, FieldLabel } from "@/components/ui/field";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTrigger,
} from "@/components/ui/popover";
import { messages } from "@/lib/messages";
import { itemName, type PlanEntry, type PlannedItemKind } from "@/lib/plan/plan";

import { recordPlannedItemAction } from "./actions";

const ACTION: Record<PlannedItemKind, { label: string; done: string; question: string }> = {
  bill: { label: "Pagar", done: "Conta paga", question: "Quanto foi pago?" },
  income: { label: "Receber", done: "Receita recebida", question: "Quanto foi recebido?" },
  contribution: { label: "Guardar", done: "Valor guardado", question: "Quanto foi guardado?" },
};

/**
 * The row's quick "Pagar", "Receber" or "Guardar": the item's amount, ready to
 * change, and "Confirmar", which records the Transaction dated today and links
 * it to the item.
 */
export function QuickRecord({ item }: { item: PlanEntry }) {
  const action = ACTION[item.kind];
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button variant="outline" size="sm" aria-label={`${action.label} ${itemName(item)}`} />
        }
      >
        {action.label}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        {open && <QuickRecordForm item={item} onDone={() => setOpen(false)} />}
      </PopoverContent>
    </Popover>
  );
}

function QuickRecordForm({ item, onDone }: { item: PlanEntry; onDone: () => void }) {
  const id = useId();
  const action = ACTION[item.kind];
  const [amount, setAmount] = useState<AmountValue>(item.amount);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      try {
        const result = await recordPlannedItemAction(item.id, { amount: amountText(amount) });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        toast.success(action.done);
        onDone();
      } catch {
        setError(messages.offline);
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3">
      <FieldLabel htmlFor={`${id}-amount`}>{action.question}</FieldLabel>
      <AmountInput
        id={`${id}-amount`}
        autoFocus
        className="h-10"
        value={amount}
        onValueChange={setAmount}
        onPasteError={setError}
        aria-invalid={error ? true : undefined}
      />
      {error && <FieldError>{error}</FieldError>}
      <PopoverDescription className="text-xs">Lançado com a data de hoje.</PopoverDescription>
      <Button type="submit" size="sm" disabled={pending}>
        <Check />
        Confirmar
      </Button>
    </form>
  );
}
