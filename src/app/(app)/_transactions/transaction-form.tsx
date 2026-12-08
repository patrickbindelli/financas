"use client";

import { type ReactNode, useId, useRef } from "react";

import { AmountInput } from "@/components/amount-input";
import { CategoryCombobox } from "@/components/category-combobox";
import { DescriptionInput } from "@/components/description-input";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { formatPeriod } from "@/lib/dates/dates";
import type { Transaction, TransactionField } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

import { SpenderChoice } from "./spender-choice";
import { type FormOptions, useTransactionDraft } from "./use-transaction-draft";

export type { FormOptions } from "./use-transaction-draft";

/**
 * Records a Transaction (quick-add) or edits one. Quick-add gets ready for the
 * next entry after saving, keeping the date and kind, and offers "Desfazer";
 * editing calls `onSaved` instead.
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
  const {
    values,
    set,
    changeDate,
    changeCategory,
    chooseSpender,
    categories,
    suggestions,
    periods,
    day,
    failure,
    setFailure,
    pending,
    save,
    resetForNext,
    invalid,
  } = useTransactionDraft(options, transaction);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    save((savedId, period) => {
      if (!transaction) {
        resetForNext();
        amountRef.current?.focus();
      }
      onSaved?.(savedId, period);
    });
  };

  const errorFor = (field?: TransactionField) =>
    failure && failure.field === field ? <FieldError>{failure.error}</FieldError> : null;
  const fieldId = (name: string) => `${id}-${name}`;
  const isExpense = values.kind === "expense";

  return (
    <form
      aria-label={transaction ? "Editar transação" : "Nova transação"}
      onSubmit={submit}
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
              <CategoryCombobox
                id={fieldId("category")}
                className="h-10"
                categories={categories}
                value={values.categoryId}
                onValueChange={changeCategory}
                aria-invalid={invalid("categoryId")}
              />
              {errorFor("categoryId")}
            </Field>
            <SpenderChoice
              name={`${id}-spender`}
              partners={options.partners}
              value={values.spenderId}
              onChange={chooseSpender}
            />
            {errorFor("spenderId")}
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
              {options.partners.map((e) => (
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
          <DescriptionInput
            id={fieldId("description")}
            className="h-10"
            value={values.description}
            onValueChange={(description) => set("description", description)}
            suggestions={suggestions}
            onPick={(suggestion) => {
              if (suggestion.categoryId) changeCategory(suggestion.categoryId);
            }}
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
