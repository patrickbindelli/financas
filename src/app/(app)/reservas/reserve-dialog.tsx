"use client";

import { type ReactElement, useId, useState, useTransition } from "react";

import { AmountInput, type AmountValue, amountText } from "@/components/amount-input";
import { AppearanceFields } from "@/components/appearance-fields";
import { InfoPopover } from "@/components/info-popover";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { CategoryColor, CategoryIcon } from "@/lib/categories/appearance";
import { messages } from "@/lib/messages";
import type { Reserve, ReserveField } from "@/lib/reserves/reserves";

import { createReserveAction, updateReserveAction } from "./actions";

/** A new Reserve's look until a Partner picks another. */
const NEW_RESERVE = { color: "green", icon: "piggy-bank" } as const;

type Failure = { error: string; field?: ReserveField };

/** Create a Reserve, or edit its name, look and Starting balance when `reserve` is given. */
export function ReserveDialog({
  reserve,
  trigger,
  open: controlledOpen,
  onOpenChange,
}: {
  reserve?: Reserve;
  trigger?: ReactElement;
  /** Controlled, for opening from a menu item. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [ownOpen, setOwnOpen] = useState(false);
  const open = controlledOpen ?? ownOpen;
  const setOpen = onOpenChange ?? setOwnOpen;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{reserve ? "Editar reserva" : "Nova reserva"}</DialogTitle>
        </DialogHeader>
        {/* Remounted on each open so the form starts clean. */}
        {open && <ReserveForm reserve={reserve} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function ReserveForm({ reserve, onDone }: { reserve?: Reserve; onDone: () => void }) {
  const id = useId();
  const [startingBalance, setStartingBalance] = useState<AmountValue>(
    reserve ? reserve.startingBalance : null,
  );
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      name: String(form.get("name") ?? ""),
      // Unchecked here: the module validates every field.
      color: String(form.get("color") ?? "") as CategoryColor,
      icon: String(form.get("icon") ?? "") as CategoryIcon,
      startingBalance: amountText(startingBalance),
    };
    startTransition(async () => {
      try {
        const result = reserve
          ? await updateReserveAction(reserve.id, values)
          : await createReserveAction(values);
        if (result.ok) onDone();
        else setFailure(result);
      } catch {
        setFailure({ error: messages.offline });
      }
    });
  };

  const errorFor = (field?: ReserveField) =>
    failure && failure.field === field ? <FieldError>{failure.error}</FieldError> : null;

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Field data-invalid={failure?.field === "name" || undefined}>
          <FieldLabel htmlFor={`${id}-name`}>Nome</FieldLabel>
          <Input
            id={`${id}-name`}
            name="name"
            defaultValue={reserve?.name}
            autoComplete="off"
            maxLength={60}
            required
            aria-invalid={failure?.field === "name" || undefined}
          />
          {errorFor("name")}
        </Field>
        <AppearanceFields
          color={reserve?.color ?? NEW_RESERVE.color}
          icon={reserve?.icon ?? NEW_RESERVE.icon}
        />
        <Field data-invalid={failure?.field === "startingBalance" || undefined}>
          <div className="flex items-center gap-1">
            <FieldLabel htmlFor={`${id}-starting`}>
              Saldo de partida <span className="font-normal text-muted-foreground">(opcional)</span>
            </FieldLabel>
            <InfoPopover label="Sobre o saldo de partida">
              Quanto a reserva já tinha antes de vocês usarem o app. Não sai da conta do casal
              nem muda a sobra. Para dinheiro novo, use &ldquo;Guardar&rdquo;.
            </InfoPopover>
          </div>
          <AmountInput
            id={`${id}-starting`}
            value={startingBalance}
            onValueChange={setStartingBalance}
            onPasteError={(error) => setFailure({ error, field: "startingBalance" })}
            aria-invalid={failure?.field === "startingBalance" || undefined}
          />
          {errorFor("startingBalance")}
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
