"use client";

import { Check, Ellipsis, Minus, Pencil, Trash2, X } from "lucide-react";
import { type ReactNode, type Ref, useId, useState } from "react";

import { AmountInput } from "@/components/amount-input";
import { CategoryCombobox, ReserveCombobox } from "@/components/category-combobox";
import { DescriptionInput } from "@/components/description-input";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { formatPeriod, periodOf } from "@/lib/dates/dates";
import { describeTransaction } from "@/lib/transactions/display";
import type { Partner, Transaction, TransactionField } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

import { DeleteTransaction } from "../_transactions/delete-transaction";
import { isMove, KindChoice, MoveChoice } from "../_transactions/kind-choice";
import type { DraftPreset } from "../_transactions/preset";
import { SpenderChoice } from "../_transactions/spender-choice";
import { type FormOptions, useTransactionDraft } from "../_transactions/use-transaction-draft";
import { TransactionSummary } from "./transaction-summary";

/**
 * A listed Transaction on a desktop layout: shown as a row, edited in place
 * when clicked. Edit and delete appear on hover or focus.
 */
export function TransactionRow({
  transaction,
  options,
  partners,
}: {
  transaction: Transaction;
  options: FormOptions;
  partners: Partner[];
}) {
  const [editing, setEditing] = useState(false);

  if (editing) {
    return (
      <TransactionEditor
        transaction={transaction}
        options={options}
        onDone={() => setEditing(false)}
      />
    );
  }

  return (
    <div
      role="group"
      aria-label={describeTransaction(transaction)}
      className="group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted/50 focus-within:bg-muted/50"
      onClick={(event) => {
        // Clicks from portals (the delete dialog and its backdrop) bubble here
        // too; only the row's own content edits it. The buttons handle theirs.
        const target = event.target as HTMLElement;
        if (!event.currentTarget.contains(target) || target.closest("button")) return;
        setEditing(true);
      }}
    >
      <TransactionSummary transaction={transaction} partners={partners} />
      <div className="flex shrink-0 gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
        <Button variant="ghost" size="icon-sm" aria-label="Editar" onClick={() => setEditing(true)}>
          <Pencil />
        </Button>
        <DeleteTransaction
          transactionId={transaction.id}
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label="Excluir">
              <Trash2 />
            </Button>
          }
        />
      </div>
    </div>
  );
}

/**
 * The row's edit mode, and the entry row when there is no `transaction`. Each
 * is its own form: Enter saves, Escape discards. It calls the same Server
 * Actions as quick-add, so validation and messages are the same.
 */
export function TransactionEditor({
  transaction,
  options,
  preset,
  onDone,
  amountRef,
}: {
  transaction?: Transaction;
  options: FormOptions;
  /** For the entry row: the kind and Reserve a Reserve card's shortcut asked for. */
  preset?: DraftPreset;
  /** After a save or a discard. The entry row stays open instead. */
  onDone?: () => void;
  amountRef?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  const draft = useTransactionDraft(options, transaction, preset);
  const { values, set, failure, invalid } = draft;
  const isExpense = values.kind === "expense";
  const move = isMove(values.kind) ? values.kind : null;
  const isEntry = !transaction;

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    draft.save(() => {
      if (isEntry) {
        draft.resetForNext();
        document.getElementById(`${id}-amount`)?.focus();
      } else onDone?.();
    });
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape") return;
    // Escape in a menu or an open list closes just that. Menus are portalled,
    // but their keys still bubble here through React.
    const target = event.target as HTMLElement;
    if (!event.currentTarget.contains(target)) return;
    if (target.getAttribute("aria-expanded") === "true") return;
    event.preventDefault();
    draft.discard();
    onDone?.();
  };

  const cellError = (field: TransactionField) =>
    failure?.field === field ? (
      <p role="alert" className="text-xs text-destructive">
        {failure.error}
      </p>
    ) : null;

  return (
    <form
      aria-label={isEntry ? "Nova transação" : "Editar transação"}
      onSubmit={submit}
      onKeyDown={onKeyDown}
      noValidate
      className={cn(
        "flex flex-col gap-1 rounded-lg p-2 ring-1",
        isEntry ? "bg-card ring-foreground/10" : "bg-muted/40 ring-ring/40",
      )}
    >
      <div className="flex flex-wrap items-start gap-2">
        {isEntry && (
          <KindChoice
            compact
            name={`${id}-kind`}
            value={values.kind}
            onChange={(kind) => set("kind", kind)}
          />
        )}

        <Cell error={cellError("amount")} className="w-40">
          <div className="flex gap-1">
            <AmountInput
              ref={amountRef}
              id={`${id}-amount`}
              aria-label="Valor"
              autoFocus={!isEntry}
              className="h-9 flex-1 text-sm"
              value={values.amount}
              onValueChange={(amount) => set("amount", amount)}
              onPasteError={(error) => draft.setFailure({ error, field: "amount" })}
              negative={isExpense && values.refund}
              aria-invalid={invalid("amount")}
              onKeyDown={(event) => {
                // "−" marks an Expense as a refund, and again to undo it.
                if (event.key === "-" && isExpense) {
                  event.preventDefault();
                  set("refund", !values.refund);
                }
              }}
            />
            {isExpense && (
              <Button
                type="button"
                variant={values.refund ? "secondary" : "ghost"}
                size="icon"
                className="size-9"
                aria-label="Estorno"
                aria-pressed={values.refund}
                title="Estorno (tecla −)"
                onClick={() => set("refund", !values.refund)}
              >
                <Minus />
              </Button>
            )}
          </div>
        </Cell>

        <Cell error={cellError("date") ?? cellError("period")} className="w-36">
          <Input
            type="date"
            aria-label="Data"
            className="h-9"
            min={options.openingDate}
            max={draft.day}
            value={values.date}
            onChange={(e) => draft.changeDate(e.target.value)}
            aria-invalid={invalid("date")}
          />
        </Cell>

        <Cell error={cellError("description")} className="min-w-40 flex-1">
          <DescriptionInput
            aria-label="Descrição"
            className="h-9"
            value={values.description}
            onValueChange={(description) => set("description", description)}
            suggestions={draft.suggestions}
            onPick={(suggestion) => {
              if (suggestion.categoryId) draft.changeCategory(suggestion.categoryId);
            }}
            aria-invalid={invalid("description")}
          />
        </Cell>

        {move ? (
          <>
            <Cell error={null}>
              <MoveChoice
                compact
                name={`${id}-move`}
                value={move}
                onChange={(kind) => set("kind", kind)}
              />
            </Cell>
            <Cell error={cellError("reserveId")} className="w-48">
              <ReserveCombobox
                aria-label="Reserva"
                className="h-9"
                reserves={draft.reserves}
                value={values.reserveId}
                onValueChange={(reserveId) => set("reserveId", reserveId)}
                aria-invalid={invalid("reserveId")}
              />
            </Cell>
          </>
        ) : isExpense ? (
          <>
            <Cell error={cellError("categoryId")} className="w-48">
              <CategoryCombobox
                aria-label="Categoria"
                className="h-9"
                categories={draft.categories}
                value={values.categoryId}
                onValueChange={draft.changeCategory}
                aria-invalid={invalid("categoryId")}
              />
            </Cell>
            <Cell error={cellError("spenderId")}>
              <SpenderChoice
                compact
                name={`${id}-spender`}
                partners={options.partners}
                value={values.spenderId}
                onChange={draft.chooseSpender}
              />
            </Cell>
          </>
        ) : (
          <Cell error={cellError("earnerId")} className="w-36">
            <NativeSelect
              aria-label="Quem recebeu"
              className="h-9"
              value={values.earnerId}
              onChange={(e) => set("earnerId", e.target.value)}
              aria-invalid={invalid("earnerId")}
            >
              {options.partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </NativeSelect>
          </Cell>
        )}

        <div className="ml-auto flex gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="Mais opções" />
              }
            >
              <Ellipsis />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Período</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={values.period}
                  onValueChange={(period) => set("period", period)}
                >
                  {draft.periods.map((p) => (
                    <DropdownMenuRadioItem key={p} value={p} closeOnClick>
                      {formatPeriod(p)}
                      {p === periodOf(values.date) && (
                        <span className="text-muted-foreground"> (da data)</span>
                      )}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {!isEntry && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9"
              aria-label="Cancelar"
              onClick={() => {
                draft.discard();
                onDone?.();
              }}
            >
              <X />
            </Button>
          )}
          <Button
            type="submit"
            size={isEntry ? "default" : "icon"}
            variant={isEntry ? "default" : "outline"}
            className={cn("h-9", !isEntry && "size-9")}
            aria-label="Salvar"
            disabled={draft.pending}
          >
            <Check />
            {isEntry && "Salvar"}
          </Button>
        </div>
      </div>
      {failure && !failure.field && (
        <p role="alert" className="px-1 text-xs text-destructive">
          {failure.error}
        </p>
      )}
    </form>
  );
}

function Cell({
  error,
  className,
  children,
}: {
  error: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("flex flex-col gap-1", className)}>{children}{error}</div>;
}
