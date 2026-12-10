"use client";

import { Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { AmountInput, type AmountValue, amountText } from "@/components/amount-input";
import {
  CategoryCombobox,
  type PickerItem,
  ReserveCombobox,
} from "@/components/category-combobox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { type CalendarDate, formatPeriod, type Period, today } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import type {
  BudgetEntry,
  PlanEntry,
  PlannedItemField,
  PlannedItemInput,
  PlannedItemKind,
} from "@/lib/plan/plan";
import type { Partner } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

import {
  createBudgetAction,
  createPlannedItemAction,
  updateBudgetAction,
  updatePlannedItemAction,
} from "./actions";

/** What the Plan's forms offer. */
export type PlanOptions = {
  /** Active Categories of either Kind, most used first. */
  categories: PickerItem[];
  /** Active Reserves. */
  reserves: PickerItem[];
  /**
   * The Categories a new Budget in this Period can have: active, Variable,
   * not the Card bill's, and not budgeted yet.
   */
  budgetCategories: PickerItem[];
  partners: Partner[];
  today: CalendarDate;
};

type Failure = { error: string; field?: PlannedItemField };

/** What the form adds: a Planned item of some kind, or a Budget. */
type FormKind = PlannedItemKind | "budget";

const KINDS: readonly (readonly [FormKind, string])[] = [
  ["income", "Receita"],
  ["bill", "Conta"],
  ["budget", "Orçamento"],
  ["contribution", "Reserva"],
];

/**
 * Adds items to an editable Plan in place, without a dialog: one row on
 * desktop, and on phones folded behind "Novo item" until opened. After each
 * item it's ready for the next, keeping the kind and the date.
 */
export function AddItemCard({ period, options }: { period: Period; options: PlanOptions }) {
  const id = useId();
  const [unfolded, setUnfolded] = useState(false);
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-xl p-4 ring-1 ring-foreground/10"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id={id} className="font-medium">
          Novo item em {formatPeriod(period)}
        </h2>
        {unfolded && (
          <Button variant="ghost" size="sm" className="md:hidden" onClick={() => setUnfolded(false)}>
            Fechar
          </Button>
        )}
      </div>
      {!unfolded && (
        <Button variant="outline" className="md:hidden" onClick={() => setUnfolded(true)}>
          <Plus />
          Novo item
        </Button>
      )}
      <div className={cn(!unfolded && "hidden md:block")}>
        {/* A new Period starts a clean form. */}
        <ItemForm key={period} period={period} options={options} inline />
      </div>
    </section>
  );
}

/** "Editar", opened from an item's menu. */
export function ItemDialog({
  period,
  options,
  item,
  open,
  onOpenChange,
}: {
  period: Period;
  options: PlanOptions;
  item: PlanEntry;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar item</DialogTitle>
        </DialogHeader>
        {/* Remounted on each open so the form starts clean. */}
        {open && (
          <ItemForm
            period={period}
            options={options}
            item={item}
            onSaved={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/** "Editar", opened from a Budget's menu. */
export function BudgetDialog({
  period,
  options,
  budget,
  open,
  onOpenChange,
}: {
  period: Period;
  options: PlanOptions;
  budget: BudgetEntry;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar orçamento</DialogTitle>
        </DialogHeader>
        {open && (
          <ItemForm
            period={period}
            options={options}
            budget={budget}
            onSaved={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * A Planned item's or a Budget's fields, for adding (inline, on the page) or editing (in
 * the dialog). The same validation and messages either way.
 */
function ItemForm({
  period,
  options,
  item,
  budget,
  inline = false,
  onSaved,
}: {
  period: Period;
  options: PlanOptions;
  item?: PlanEntry;
  budget?: BudgetEntry;
  /** One row on desktop, ready for the next item after saving. */
  inline?: boolean;
  onSaved?: () => void;
}) {
  const id = useId();
  const firstField = useRef<HTMLInputElement>(null);
  const editing = item ?? budget;
  const [kind, setKind] = useState<FormKind>(budget ? "budget" : (item?.kind ?? "bill"));
  const [name, setName] = useState(item?.name ?? "");
  const [amount, setAmount] = useState<AmountValue>(editing ? editing.amount : null);
  // Worked out on the client: the page may have been open since another day.
  const [date, setDate] = useState(() => item?.date ?? today());
  const [earnerId, setEarnerId] = useState(item?.earnerId ?? "");
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? budget?.categoryId ?? "");
  const [reserveId, setReserveId] = useState(item?.reserveId ?? "");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, startTransition] = useTransition();

  // The add form can stay open past midnight: a date still on the old today
  // moves with it when the page comes back into view.
  const day = useRef(date);
  useEffect(() => {
    if (editing) return;
    const sync = () => {
      const now = today();
      const was = day.current;
      if (now === was) return;
      day.current = now;
      setDate((current) => (current === was ? now : current));
    };
    const onVisible = () => document.visibilityState === "visible" && sync();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", sync);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", sync);
    };
  }, [editing]);

  // The active Categories and Reserves, plus an archived one the item already has.
  const categories = [...options.categories];
  if (item?.category && !categories.some((c) => c.id === item.category!.id)) {
    categories.push(item.category);
  }
  // A Budget being edited keeps its own Category on offer.
  const budgetCategories = [...options.budgetCategories];
  if (budget && !budgetCategories.some((c) => c.id === budget.category.id)) {
    budgetCategories.push(budget.category);
  }
  const reserves = [...options.reserves];
  if (item?.reserve && !reserves.some((r) => r.id === item.reserve!.id)) {
    reserves.push(item.reserve);
  }

  /**
   * Switches the kind. A Category picked for a bill goes when it isn't one a
   * Budget can have, so nothing hidden is sent.
   */
  const changeKind = (next: FormKind) => {
    setKind(next);
    if (next === "budget" && !budgetCategories.some((c) => c.id === categoryId)) {
      setCategoryId("");
    }
  };

  /** Ready for the next item: the kind and the date stay. */
  const resetForNext = () => {
    setName("");
    setAmount(null);
    setEarnerId("");
    setCategoryId("");
    setReserveId("");
    setFailure(null);
    firstField.current?.focus();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (kind === "budget") {
      const values = { categoryId, amount: amountText(amount) };
      startTransition(async () => {
        try {
          const result = budget
            ? await updateBudgetAction(budget.id, values)
            : await createBudgetAction(period, values);
          if (!result.ok) {
            setFailure(result);
            return;
          }
          if (!budget) {
            toast.success("Orçamento adicionado");
            resetForNext();
          }
          onSaved?.();
        } catch {
          setFailure({ error: messages.offline });
        }
      });
      return;
    }
    const values: PlannedItemInput = {
      kind,
      name,
      amount: amountText(amount),
      date,
      earnerId,
      categoryId,
      reserveId,
    };
    startTransition(async () => {
      try {
        const result = item
          ? await updatePlannedItemAction(item.id, period, values)
          : await createPlannedItemAction(period, values);
        if (!result.ok) {
          setFailure(result);
          return;
        }
        if (!item) {
          toast.success("Item adicionado");
          resetForNext();
        }
        onSaved?.();
      } catch {
        setFailure({ error: messages.offline });
      }
    });
  };

  const invalid = (field: PlannedItemField) => failure?.field === field || undefined;
  // Inline, the row's fields line up, so every message goes under the row.
  const errorFor = (field?: PlannedItemField) =>
    !inline && failure && failure.field === field ? <FieldError>{failure.error}</FieldError> : null;
  const fieldId = (field: string) => `${id}-${field}`;
  const height = inline ? "h-9" : "h-10";
  /** Inline, each field's share of the desktop row. */
  const cell = (share: 1 | 1.5 | 2) =>
    inline
      ? cn("md:min-w-36", { 1: "md:flex-1", 1.5: "md:flex-[1.5]", 2: "md:flex-[2]" }[share])
      : undefined;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {/* An item keeps its kind: edits change everything else. */}
      <fieldset
        className={cn("grid grid-cols-4 rounded-lg bg-muted p-1", inline && "md:w-[26rem]")}
        disabled={Boolean(editing)}
      >
        <legend className="sr-only">Tipo</legend>
        {KINDS.map(([option, label]) => (
          <label
            key={option}
            className={cn(
              "relative flex h-8 cursor-pointer items-center justify-center rounded-md text-sm font-medium text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:cursor-default",
              kind === option && "bg-background text-foreground shadow-sm",
            )}
          >
            <input
              type="radio"
              name={`${id}-kind`}
              value={option}
              checked={kind === option}
              onChange={() => changeKind(option)}
              className="absolute inset-0 cursor-pointer appearance-none rounded-md outline-none disabled:cursor-default"
            />
            {label}
          </label>
        ))}
      </fieldset>
      {errorFor("kind")}

      <div
        className={cn(
          "flex flex-col gap-4",
          inline && "md:flex-row md:flex-wrap md:items-end md:gap-3",
        )}
      >
        {kind === "budget" ? (
          <Field data-invalid={invalid("categoryId")} className={cell(2)}>
            <FieldLabel htmlFor={fieldId("category")}>Categoria</FieldLabel>
            <CategoryCombobox
              id={fieldId("category")}
              className={height}
              categories={budgetCategories}
              value={categoryId}
              onValueChange={setCategoryId}
              aria-invalid={invalid("categoryId")}
            />
            {errorFor("categoryId")}
          </Field>
        ) : kind === "contribution" ? (
          <Field data-invalid={invalid("reserveId")} className={cell(2)}>
            <FieldLabel htmlFor={fieldId("reserve")}>Reserva</FieldLabel>
            <ReserveCombobox
              id={fieldId("reserve")}
              className={height}
              reserves={reserves}
              value={reserveId}
              onValueChange={setReserveId}
              aria-invalid={invalid("reserveId")}
            />
            {errorFor("reserveId")}
          </Field>
        ) : (
          <Field data-invalid={invalid("name")} className={cell(2)}>
            <FieldLabel htmlFor={fieldId("name")}>Nome</FieldLabel>
            <Input
              ref={firstField}
              id={fieldId("name")}
              className={height}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === "income" ? "Salário" : "Aluguel"}
              autoComplete="off"
              maxLength={60}
              aria-invalid={invalid("name")}
            />
            {errorFor("name")}
          </Field>
        )}

        <Field data-invalid={invalid("amount")} className={cell(1)}>
          <FieldLabel htmlFor={fieldId("amount")}>Valor</FieldLabel>
          <AmountInput
            ref={kind === "contribution" || kind === "budget" ? firstField : undefined}
            id={fieldId("amount")}
            className={height}
            value={amount}
            onValueChange={setAmount}
            onPasteError={(error) => setFailure({ error, field: "amount" })}
            aria-invalid={invalid("amount")}
          />
          {errorFor("amount")}
        </Field>

        {kind === "bill" && (
          <Field data-invalid={invalid("categoryId")} className={cell(1.5)}>
            <FieldLabel htmlFor={fieldId("category")}>Categoria</FieldLabel>
            <CategoryCombobox
              id={fieldId("category")}
              className={height}
              categories={categories}
              value={categoryId}
              onValueChange={setCategoryId}
              aria-invalid={invalid("categoryId")}
            />
            {errorFor("categoryId")}
          </Field>
        )}

        {kind === "income" && (
          <Field data-invalid={invalid("earnerId")} className={cell(1)}>
            <FieldLabel htmlFor={fieldId("earner")}>Quem recebe</FieldLabel>
            <NativeSelect
              id={fieldId("earner")}
              className={height}
              value={earnerId}
              onChange={(e) => setEarnerId(e.target.value)}
              aria-invalid={invalid("earnerId")}
            >
              <option value="" disabled>
                Escolha
              </option>
              {options.partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.name}
                </option>
              ))}
            </NativeSelect>
            {errorFor("earnerId")}
          </Field>
        )}

        {kind !== "budget" && (
          <Field data-invalid={invalid("date")} className={cell(1)}>
            <FieldLabel htmlFor={fieldId("date")}>
              {kind === "bill" ? "Pagar até" : "Data prevista"}
            </FieldLabel>
            <Input
              id={fieldId("date")}
              type="date"
              className={height}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={invalid("date")}
            />
            {errorFor("date")}
          </Field>
        )}

        {inline && (
          // Outline: the sidebar's "Adicionar" keeps the accent.
          <Button type="submit" variant="outline" disabled={pending}>
            <Plus />
            Adicionar ao plano
          </Button>
        )}
      </div>

      {failure && (inline || !failure.field) && <FieldError>{failure.error}</FieldError>}

      {!inline && (
        <DialogFooter>
          <Button type="submit" disabled={pending}>
            Salvar
          </Button>
        </DialogFooter>
      )}
    </form>
  );
}
