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
import {
  type BudgetCopyChoice,
  type CopyChoice,
  type CopyInput,
  type ItemCopyChoice,
  itemName,
} from "@/lib/plan/plan";

import { copyFromPreviousAction } from "./actions";
import type { PlanOptions } from "./item-dialog";

/** A row's choice: whether it's copied, and the replacement for an archived Category or Reserve. */
type RowPick = { chosen: boolean; replacement: string };

/** What a fulfilled item's Transaction did. */
const DONE_LABEL = { income: "recebido", bill: "pago", contribution: "guardado" } as const;

/** Why a chosen copy needs another Category or Reserve. */
const ARCHIVED_LABEL = {
  category: "Categoria arquivada",
  reserve: "Reserva arquivada",
  "not-variable": "A categoria não é mais variável",
} as const;

/** A row's name, for labels. */
const choiceName = (c: CopyChoice) =>
  c.type === "budget" ? `orçamento de ${c.source.category.name}` : itemName(c.source);

/**
 * "Copiar do mês anterior": the previous Period's items and Budgets to choose
 * from, each beside what it actually came to. All are chosen in advance when
 * the Plan is empty, none otherwise. One whose Category or Reserve is
 * archived (or, for a Budget, no longer Variable) needs another, or to be
 * left out, before the copy can be confirmed. Copies keep the planned amount.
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
  const reserveOf = (c: ItemCopyChoice) =>
    (c.archived === "reserve" ? picks[c.source.id].replacement : c.source.reserveId) || null;
  const reservesFor = (row: CopyChoice) => {
    const taken = new Set([
      ...plannedReserveIds,
      ...chosen
        .filter((c): c is ItemCopyChoice => c !== row && c.type === "item")
        .filter((c) => c.source.kind === "contribution")
        .map(reserveOf),
    ]);
    return options.reserves.filter((r) => !taken.has(r.id));
  };

  // Likewise, a Budget can't go to a Category this Plan already budgets
  // (left out of `budgetCategories`), or that another chosen copy goes to.
  const categoryOf = (c: BudgetCopyChoice) =>
    (c.archived ? picks[c.source.id].replacement : c.source.categoryId) || null;
  const budgetCategoriesFor = (row: CopyChoice) => {
    const taken = new Set(
      chosen
        .filter((c): c is BudgetCopyChoice => c !== row && c.type === "budget")
        .map(categoryOf),
    );
    return options.budgetCategories.filter((c) => !taken.has(c.id));
  };
  // Two chosen Budgets going to one Category, as when a replacement is picked
  // before that Category's own Budget is ticked: neither can be copied as is.
  const budgetTargets = chosen
    .filter((c): c is BudgetCopyChoice => c.type === "budget")
    .map(categoryOf)
    .filter(Boolean);
  const clashes = (c: CopyChoice) =>
    c.type === "budget" &&
    Boolean(categoryOf(c)) &&
    budgetTargets.filter((target) => target === categoryOf(c)).length > 1;

  const confirm = () => {
    const input: CopyInput[] = chosen.map((c) => ({
      sourceId: c.source.id,
      ...((c.archived === "category" || c.archived === "not-variable") && {
        categoryId: picks[c.source.id].replacement,
      }),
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
                  <ChoiceLabel choice={choice} />
                  {choice.state === "copied" && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">Já copiado</span>
                  )}
                  {choice.state === "reserve-planned" && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                      Indisponível: esta reserva já está no plano
                    </span>
                  )}
                  {choice.state === "category-planned" && (
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                      Indisponível: esta categoria já tem orçamento no plano
                    </span>
                  )}
                </label>
                <ChoiceAmounts choice={choice} />
              </div>
              {available && pick.chosen && clashes(choice) && (
                <FieldError className="pl-7">
                  Outro orçamento escolhido vai para a mesma categoria. Desmarque um deles ou troque
                  a categoria.
                </FieldError>
              )}
              {available && pick.chosen && choice.archived && (
                <div className="flex flex-col gap-1.5 pl-7">
                  <span className="text-xs font-medium">
                    {ARCHIVED_LABEL[choice.archived]}: escolha outra ou descarte
                    {choice.type === "budget" ? " o orçamento" : " o item"}.
                  </span>
                  <div className="flex items-center gap-2">
                    {choice.archived === "reserve" ? (
                      <ReserveCombobox
                        className="h-9 flex-1"
                        aria-label={`Nova reserva para ${choiceName(choice)}`}
                        reserves={reservesFor(choice)}
                        value={pick.replacement}
                        onValueChange={(replacement) => update(source.id, { replacement })}
                      />
                    ) : (
                      <CategoryCombobox
                        className="h-9 flex-1"
                        aria-label={`Nova categoria para ${choiceName(choice)}`}
                        categories={
                          choice.type === "budget" ? budgetCategoriesFor(choice) : options.categories
                        }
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
          disabled={
            pending || chosen.length === 0 || unresolved.length > 0 || chosen.some(clashes)
          }
        >
          {chosen.length === 1 ? "Copiar 1 item" : `Copiar ${chosen.length} itens`}
        </Button>
      </DialogFooter>
    </>
  );
}

/** A row's name and Category or Reserve, and for an item where its date lands. */
function ChoiceLabel({ choice }: { choice: CopyChoice }) {
  if (choice.type === "budget") {
    const { category } = choice.source;
    return (
      <>
        <CategoryChip category={category} archived={category.archived} />
        <span className="text-xs text-muted-foreground">Orçamento</span>
      </>
    );
  }
  const { source } = choice;
  return (
    <>
      {source.kind === "contribution" && source.reserve ? (
        <ReserveChip reserve={source.reserve} archived={source.reserve.archived} />
      ) : (
        <span className="truncate font-medium">{itemName(source)}</span>
      )}
      {source.kind === "bill" && source.category && (
        <CategoryChip category={source.category} archived={source.category.archived} />
      )}
      <span className="text-xs text-muted-foreground">{formatDayMonth(choice.date)}</span>
    </>
  );
}

/**
 * The planned amount, which the copy keeps, and beside it what it actually
 * came to: a fulfilled item's Transaction, or what a Budget spent.
 */
function ChoiceAmounts({ choice }: { choice: CopyChoice }) {
  const actual =
    choice.type === "budget"
      ? { label: "gasto", amount: choice.source.spent }
      : choice.source.link && {
          label: DONE_LABEL[choice.source.kind],
          amount: choice.source.link.amount,
        };
  return (
    <div className="flex shrink-0 flex-col items-end text-sm">
      <SignedAmount amount={choice.source.amount} kind="plain" />
      {actual && (
        <span className="text-xs text-muted-foreground">
          {actual.label} <SignedAmount amount={actual.amount} kind="plain" />
        </span>
      )}
    </div>
  );
}
