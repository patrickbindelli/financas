"use client";

import { Copy } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";

import { CategoryChip, ReserveChip } from "@/components/category-chip";
import { CategoryCombobox, ReserveCombobox } from "@/components/category-combobox";
import { SignedAmount } from "@/components/signed-amount";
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
import { FieldError } from "@/components/ui/field";
import { formatDayMonth, formatPeriod, type Period, shiftPeriod } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import { type CopyChoice, type CopyInput, itemName } from "@/lib/plan/plan";

import { copyFromPreviousAction } from "./actions";
import type { PlanOptions } from "./item-dialog";

/** A row's choice: whether it's copied, and the replacement for an archived Category or Reserve. */
type RowPick = { chosen: boolean; replacement: string };

/**
 * "Copiar do mês anterior": the previous Period's items to choose from. All
 * are chosen in advance when the Plan is empty, none otherwise. An item whose
 * Category or Reserve is archived needs an active one, or to be left out,
 * before the copy can be confirmed.
 */
export function CopyDialog({
  period,
  choices,
  options,
  plannedReserveIds,
}: {
  period: Period;
  choices: CopyChoice[];
  options: PlanOptions;
  /** The Reserves this Plan already has a Planned contribution for. */
  plannedReserveIds: string[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" />}>
        <Copy />
        Copiar do mês anterior
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Copiar de {formatPeriod(shiftPeriod(period, -1))}</DialogTitle>
          <DialogDescription>
            As cópias entram em {formatPeriod(period)} pendentes, com as datas um mês depois.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <CopyForm
            period={period}
            choices={choices}
            options={options}
            plannedReserveIds={plannedReserveIds}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CopyForm({
  period,
  choices,
  options,
  plannedReserveIds,
  onDone,
}: {
  period: Period;
  choices: CopyChoice[];
  options: PlanOptions;
  plannedReserveIds: string[];
  onDone: () => void;
}) {
  const id = useId();
  const [picks, setPicks] = useState<Record<string, RowPick>>(() =>
    Object.fromEntries(
      choices.map((c) => [c.source.id, { chosen: c.preselected, replacement: "" }]),
    ),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (sourceId: string, change: Partial<RowPick>) =>
    setPicks((all) => ({ ...all, [sourceId]: { ...all[sourceId], ...change } }));

  const chosen = choices.filter((c) => c.state === "available" && picks[c.source.id].chosen);
  const unresolved = chosen.filter((c) => c.archived && !picks[c.source.id].replacement);

  // A Planned contribution can't go to a Reserve this Plan already has, or
  // that another chosen copy goes to.
  const reserveOf = (c: CopyChoice) =>
    (c.archived === "reserve" ? picks[c.source.id].replacement : c.source.reserveId) || null;
  const reservesFor = (row: CopyChoice) => {
    const taken = new Set([
      ...plannedReserveIds,
      ...chosen.filter((c) => c !== row && c.source.kind === "contribution").map(reserveOf),
    ]);
    return options.reserves.filter((r) => !taken.has(r.id));
  };

  const confirm = () => {
    const input: CopyInput[] = chosen.map((c) => ({
      sourceId: c.source.id,
      ...(c.archived === "category" && { categoryId: picks[c.source.id].replacement }),
      ...(c.archived === "reserve" && { reserveId: picks[c.source.id].replacement }),
    }));
    startTransition(async () => {
      try {
        const result = await copyFromPreviousAction(period, input);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        toast(result.count === 1 ? "1 item copiado" : `${result.count} itens copiados`);
        onDone();
      } catch {
        setError(messages.offline);
      }
    });
  };

  return (
    <>
      <ul className="-mx-2 flex max-h-[60svh] flex-col overflow-y-auto">
        {choices.map((choice) => {
          const { source } = choice;
          const pick = picks[source.id];
          const available = choice.state === "available";
          const rowId = `${id}-${source.id}`;
          return (
            <li key={source.id} className="flex flex-col gap-2 rounded-md px-2 py-2">
              <div className="flex items-center gap-3">
                <input
                  id={rowId}
                  type="checkbox"
                  className="size-4 shrink-0 accent-primary"
                  checked={available && pick.chosen}
                  disabled={!available}
                  onChange={(e) => update(source.id, { chosen: e.target.checked })}
                />
                <label
                  htmlFor={rowId}
                  className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-sm"
                >
                  {source.kind === "contribution" && source.reserve ? (
                    <ReserveChip reserve={source.reserve} archived={source.reserve.archived} />
                  ) : (
                    <span className="truncate font-medium">{itemName(source)}</span>
                  )}
                  {source.kind === "bill" && source.category && (
                    <CategoryChip category={source.category} archived={source.category.archived} />
                  )}
                  <span className="text-xs text-muted-foreground">{formatDayMonth(choice.date)}</span>
                  {choice.state === "copied" && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">Já copiado</span>
                  )}
                  {choice.state === "reserve-planned" && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                      Indisponível: esta reserva já está no plano
                    </span>
                  )}
                </label>
                <SignedAmount amount={source.amount} kind="plain" className="shrink-0 text-sm" />
              </div>
              {available && pick.chosen && choice.archived && (
                <div className="flex flex-col gap-1.5 pl-7">
                  <span className="text-xs font-medium">
                    {choice.archived === "category" ? "Categoria arquivada" : "Reserva arquivada"}
                    : escolha outra ou descarte o item.
                  </span>
                  <div className="flex items-center gap-2">
                    {choice.archived === "category" ? (
                      <CategoryCombobox
                        className="h-9 flex-1"
                        aria-label={`Nova categoria para ${itemName(source)}`}
                        categories={options.categories}
                        value={pick.replacement}
                        onValueChange={(replacement) => update(source.id, { replacement })}
                      />
                    ) : (
                      <ReserveCombobox
                        className="h-9 flex-1"
                        aria-label={`Nova reserva para ${itemName(source)}`}
                        reserves={reservesFor(choice)}
                        value={pick.replacement}
                        onValueChange={(replacement) => update(source.id, { replacement })}
                      />
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => update(source.id, { chosen: false, replacement: "" })}
                    >
                      Descartar
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && <FieldError>{error}</FieldError>}
      <DialogFooter>
        <Button
          onClick={confirm}
          disabled={pending || chosen.length === 0 || unresolved.length > 0}
        >
          {chosen.length === 1 ? "Copiar 1 item" : `Copiar ${chosen.length} itens`}
        </Button>
      </DialogFooter>
    </>
  );
}
