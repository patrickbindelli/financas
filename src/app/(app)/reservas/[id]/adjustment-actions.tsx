"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { AmountInput, type AmountValue, amountText } from "@/components/amount-input";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { type CalendarDate, today } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import type { Centavos } from "@/lib/money/money";
import type { AdjustmentEditField } from "@/lib/reserves/reserves";

import { deleteAdjustmentAction, updateAdjustmentAction } from "../actions";

type Adjustment = { id: string; amount: Centavos; date: CalendarDate };

/** Edit and delete for one Balance adjustment, on its line in the history. */
export function AdjustmentActions({
  adjustment,
  openingDate,
}: {
  adjustment: Adjustment;
  openingDate: CalendarDate;
}) {
  return (
    <div className="flex shrink-0 gap-0.5">
      <EditAdjustment adjustment={adjustment} openingDate={openingDate} />
      <DeleteAdjustment id={adjustment.id} />
    </div>
  );
}

function EditAdjustment({
  adjustment,
  openingDate,
}: {
  adjustment: Adjustment;
  openingDate: CalendarDate;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="ghost" size="icon-sm" aria-label="Editar ajuste" title="Editar ajuste">
            <Pencil />
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar ajuste</DialogTitle>
        </DialogHeader>
        {open && (
          <EditForm
            adjustment={adjustment}
            openingDate={openingDate}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditForm({
  adjustment,
  openingDate,
  onDone,
}: {
  adjustment: Adjustment;
  openingDate: CalendarDate;
  onDone: () => void;
}) {
  const id = useId();
  const [amount, setAmount] = useState<AmountValue>(Math.abs(adjustment.amount));
  const [loss, setLoss] = useState(adjustment.amount < 0);
  const [date, setDate] = useState<string>(adjustment.date);
  const [day] = useState(() => today());
  const [failure, setFailure] = useState<{ error: string; field?: AdjustmentEditField } | null>(
    null,
  );
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    startTransition(async () => {
      try {
        const result = await updateAdjustmentAction(adjustment.id, {
          amount: amountText(amount),
          loss,
          date,
        });
        if (!result.ok) {
          setFailure(result);
          return;
        }
        toast.success("Ajuste salvo");
        onDone();
      } catch {
        setFailure({ error: messages.offline });
      }
    });
  };

  const errorFor = (field?: AdjustmentEditField) =>
    failure && failure.field === field ? <FieldError>{failure.error}</FieldError> : null;

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <FieldSet>
          <FieldLegend variant="label">Tipo</FieldLegend>
          <div className="flex gap-4">
            {(
              [
                [false, "Rendimento"],
                [true, "Perda"],
              ] as const
            ).map(([isLoss, label]) => (
              <label key={label} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`${id}-direction`}
                  checked={loss === isLoss}
                  onChange={() => setLoss(isLoss)}
                  className="size-4 accent-primary"
                />
                {label}
              </label>
            ))}
          </div>
        </FieldSet>
        <Field data-invalid={failure?.field === "amount" || undefined}>
          <FieldLabel htmlFor={`${id}-amount`}>Diferença</FieldLabel>
          <AmountInput
            id={`${id}-amount`}
            value={amount}
            onValueChange={setAmount}
            onPasteError={(error) => setFailure({ error, field: "amount" })}
            negative={loss}
            aria-invalid={failure?.field === "amount" || undefined}
          />
          {errorFor("amount")}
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
        <Button type="submit" disabled={pending}>
          Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}

function DeleteAdjustment({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      try {
        const result = await deleteAdjustmentAction(id);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setOpen(false);
        toast("Ajuste excluído");
      } catch {
        toast.error(messages.offline);
      }
    });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger
        render={
          <Button variant="ghost" size="icon-sm" aria-label="Excluir ajuste" title="Excluir ajuste">
            <Trash2 />
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogTitle>Excluir este ajuste?</AlertDialogTitle>
        <AlertDialogDescription>
          Ele sai do histórico e do saldo da reserva. Não dá para desfazer.
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>Cancelar</AlertDialogClose>
          <Button variant="destructive" disabled={pending} onClick={remove}>
            Excluir
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
