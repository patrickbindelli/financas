"use client";

import { type ReactNode, useEffect, useId, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { AmountInput, type AmountValue, amountText } from "@/components/amount-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  type CalendarDate,
  formatPeriod,
  periodOf,
  shiftPeriod,
  today,
} from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import type {
  Earner,
  Transaction,
  TransactionField,
  TransactionInput,
  TransactionKind,
} from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
} from "./actions";

export type FormOptions = {
  /** Active Categories, most used first. */
  categories: { id: string; name: string; archived: boolean }[];
  earners: Earner[];
  /** The signed-in Partner, the default Earner. */
  partnerId: string;
  today: CalendarDate;
  openingDate: CalendarDate;
};

type Failure = { error: string; field?: TransactionField };

const isDate = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text);

function initialValues(options: FormOptions, transaction?: Transaction, day = options.today) {
  return {
    kind: transaction?.kind ?? ("expense" as TransactionKind),
    amount: (transaction ? Math.abs(transaction.amount) : null) as AmountValue,
    refund: transaction ? transaction.kind === "expense" && transaction.amount < 0 : false,
    categoryId: transaction?.category?.id ?? "",
    earnerId: transaction?.earner?.id ?? options.partnerId,
    date: transaction?.date ?? day,
    period: transaction?.period ?? periodOf(day),
    description: transaction?.description ?? "",
  };
}

/**
 * Records a Transaction (quick-add) or edits one. Quick-add clears itself
 * after saving and offers "Desfazer"; editing calls `onSaved` instead.
 */
export function TransactionForm({
  options,
  transaction,
  onSaved,
  footer,
}: {
  options: FormOptions;
  transaction?: Transaction;
  /** Called with the saved Transaction's id and Period. */
  onSaved?: (id: string, period: string) => void;
  footer?: ReactNode;
}) {
  const id = useId();
  const amountRef = useRef<HTMLInputElement>(null);
  const [values, setValues] = useState(() => initialValues(options, transaction));
  const [failure, setFailure] = useState<Failure | null>(null);
  const [pending, startTransition] = useTransition();

  // Today, kept current: the installed app can stay open past midnight. When
  // the day turns, a new Transaction still dated the old today moves with it.
  const [day, setDay] = useState(options.today);
  const dayRef = useRef(options.today);
  const syncDay = () => {
    const now = today();
    const was = dayRef.current;
    if (now === was) return now;
    dayRef.current = now;
    setDay(now);
    if (!transaction) {
      setValues((v) => (v.date === was ? { ...v, date: now, period: periodOf(now) } : v));
    }
    return now;
  };
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && syncDay();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", syncDay);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", syncDay);
    };
  });

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const changeDate = (date: string) =>
    // A new date puts the Transaction back in that date's Period.
    setValues((v) => ({ ...v, date, period: isDate(date) ? periodOf(date) : v.period }));

  const categories = [...options.categories];
  const current = transaction?.category;
  if (current && !categories.some((c) => c.id === current.id)) {
    categories.push(current);
  }

  const basePeriod = isDate(values.date) ? periodOf(values.date) : periodOf(day);
  // Nothing is filed before the Opening balance's Period: it already counts it.
  const firstPeriod = periodOf(options.openingDate);
  const periods = [-1, 0, 1]
    .map((by) => shiftPeriod(basePeriod, by))
    .filter((period) => period >= firstPeriod);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const input: TransactionInput = {
      kind: values.kind,
      amount: amountText(values.amount),
      refund: values.refund,
      date: values.date,
      period: values.period,
      description: values.description,
      categoryId: values.categoryId,
      earnerId: values.earnerId,
    };
    startTransition(async () => {
      let result;
      try {
        result = transaction
          ? await updateTransactionAction(transaction.id, input)
          : await createTransactionAction(input);
      } catch {
        // The request never got an answer: keep everything as typed.
        setFailure({ error: messages.offline });
        return;
      }
      if (!result.ok) {
        setFailure(result);
        return;
      }
      setFailure(null);
      if (transaction) {
        toast.success("Transação salva");
      } else {
        setValues(initialValues(options, undefined, syncDay()));
        amountRef.current?.focus();
        const saved = result.id;
        toast.success("Transação salva", {
          action: { label: "Desfazer", onClick: () => undo(saved) },
        });
      }
      onSaved?.(result.id, result.period);
    });
  };

  const errorFor = (field?: TransactionField) =>
    failure && failure.field === field ? <FieldError>{failure.error}</FieldError> : null;
  const invalid = (field: TransactionField) => failure?.field === field || undefined;
  const fieldId = (name: string) => `${id}-${name}`;
  const isExpense = values.kind === "expense";

  return (
    <form
      aria-label={transaction ? "Editar transação" : "Nova transação"}
      onSubmit={save}
      noValidate
    >
      <FieldGroup className="gap-4">
        <fieldset className="grid grid-cols-2 rounded-lg bg-muted p-1">
          <legend className="sr-only">Tipo</legend>
          {(
            [
              ["expense", "Despesa"],
              ["income", "Receita"],
            ] as const
          ).map(([kind, label]) => (
            <label
              key={kind}
              className={cn(
                "relative flex h-9 cursor-pointer items-center justify-center rounded-md text-sm font-medium text-muted-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                values.kind === kind && "bg-background text-foreground shadow-sm",
              )}
            >
              <input
                type="radio"
                name={`${id}-kind`}
                value={kind}
                checked={values.kind === kind}
                onChange={() => set("kind", kind)}
                className="absolute inset-0 cursor-pointer appearance-none rounded-md outline-none"
              />
              {label}
            </label>
          ))}
        </fieldset>

        <Field data-invalid={invalid("amount")}>
          <FieldLabel htmlFor={fieldId("amount")}>Valor</FieldLabel>
          <AmountInput
            ref={amountRef}
            id={fieldId("amount")}
            autoFocus
            className="h-12 text-2xl"
            value={values.amount}
            onValueChange={(amount) => set("amount", amount)}
            onPasteError={(error) => setFailure({ error, field: "amount" })}
            negative={isExpense && values.refund}
            aria-invalid={invalid("amount")}
          />
          {errorFor("amount")}
        </Field>

        {isExpense ? (
          <>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values.refund}
                onChange={(e) => set("refund", e.target.checked)}
                className="size-4 accent-primary"
              />
              Estorno
              <span className="text-muted-foreground">(devolução de uma despesa)</span>
            </label>
            <Field data-invalid={invalid("categoryId")}>
              <FieldLabel htmlFor={fieldId("category")}>Categoria</FieldLabel>
              <NativeSelect
                id={fieldId("category")}
                className="h-10"
                value={values.categoryId}
                onChange={(e) => set("categoryId", e.target.value)}
                aria-invalid={invalid("categoryId")}
              >
                <option value="">Escolha…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.archived ? `${c.name} (arquivada)` : c.name}
                  </option>
                ))}
              </NativeSelect>
              {errorFor("categoryId")}
            </Field>
          </>
        ) : (
          <Field data-invalid={invalid("earnerId")}>
            <FieldLabel htmlFor={fieldId("earner")}>Quem recebeu</FieldLabel>
            <NativeSelect
              id={fieldId("earner")}
              className="h-10"
              value={values.earnerId}
              onChange={(e) => set("earnerId", e.target.value)}
              aria-invalid={invalid("earnerId")}
            >
              {options.earners.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </NativeSelect>
            {errorFor("earnerId")}
          </Field>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field data-invalid={invalid("date")}>
            <FieldLabel htmlFor={fieldId("date")}>Data</FieldLabel>
            <Input
              id={fieldId("date")}
              type="date"
              className="h-10"
              min={options.openingDate}
              max={day}
              value={values.date}
              onChange={(e) => changeDate(e.target.value)}
              aria-invalid={invalid("date")}
            />
          </Field>
          <Field data-invalid={invalid("period")}>
            <FieldLabel htmlFor={fieldId("period")}>Período</FieldLabel>
            <NativeSelect
              id={fieldId("period")}
              className="h-10"
              value={values.period}
              onChange={(e) => set("period", e.target.value)}
              aria-invalid={invalid("period")}
            >
              {periods.map((p) => (
                <option key={p} value={p}>
                  {formatPeriod(p)}
                </option>
              ))}
            </NativeSelect>
          </Field>
        </div>
        {errorFor("date")}
        {errorFor("period")}

        <Field data-invalid={invalid("description")}>
          <FieldLabel htmlFor={fieldId("description")}>
            Descrição <span className="font-normal text-muted-foreground">(opcional)</span>
          </FieldLabel>
          <Input
            id={fieldId("description")}
            className="h-10"
            autoComplete="off"
            maxLength={200}
            value={values.description}
            onChange={(e) => set("description", e.target.value)}
            aria-invalid={invalid("description")}
          />
          {errorFor("description")}
        </Field>

        {failure && !failure.field && <FieldError>{failure.error}</FieldError>}

        <Button type="submit" size="lg" className="h-12 text-base" disabled={pending}>
          Salvar
        </Button>
        {footer}
      </FieldGroup>
    </form>
  );
}

async function undo(id: string) {
  try {
    const result = await deleteTransactionAction(id);
    if (result.ok) toast("Transação removida");
    else toast.error(result.error);
  } catch {
    toast.error(messages.offline);
  }
}
