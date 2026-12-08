"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { type AmountValue, amountText } from "@/components/amount-input";
import type { ComboboxCategory, PickerItem } from "@/components/category-combobox";
import type { Category } from "@/lib/categories/categories";
import { type CalendarDate, periodOf, shiftPeriod, today } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import {
  defaultSpender,
  type DescriptionSuggestion,
  spenderOf,
  suggestDescriptions,
} from "@/lib/transactions/display";
import type {
  Partner,
  Transaction,
  TransactionField,
  TransactionInput,
  TransactionKind,
} from "@/lib/transactions/transactions";

import type { DraftPreset } from "./preset";
import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
} from "./actions";

/** A Category as the forms offer it. */
export type FormCategory = Pick<Category, "id" | "name" | "kind" | "isCardBill" | "color" | "icon">;

/** A Reserve as the forms offer it. */
export type FormReserve = Pick<PickerItem, "id" | "name" | "color" | "icon">;

/** What the Transaction forms offer. */
export type FormOptions = {
  /** Active Categories, most used first. */
  categories: FormCategory[];
  /** Active Reserves, for Contributions and Withdrawals. */
  reserves: FormReserve[];
  /** Both Partners: the Earners and Spenders to choose from. */
  partners: Partner[];
  /** Past Expense descriptions, latest first. */
  suggestions: DescriptionSuggestion[];
  /** The signed-in Partner: the default Earner, and the Recorder. */
  partnerId: string;
  today: CalendarDate;
  openingDate: CalendarDate;
};

export type DraftFailure = { error: string; field?: TransactionField };

/** A draft's Spender value for the couple. */
export const COUPLE = "";

const isDate = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text);

function initialValues(
  options: FormOptions,
  transaction?: Transaction,
  day = options.today,
  preset?: DraftPreset,
) {
  const spender = transaction && spenderOf(transaction);
  // A preset Reserve counts only while it is active.
  const presetReserve = preset && options.reserves.some((r) => r.id === preset.reserveId);
  return {
    kind: transaction?.kind ?? (preset?.kind ?? ("expense" as TransactionKind)),
    amount: (transaction ? Math.abs(transaction.amount) : null) as AmountValue,
    refund: transaction ? transaction.kind === "expense" && transaction.amount < 0 : false,
    categoryId: transaction?.category?.id ?? "",
    reserveId: transaction?.reserve?.id ?? (presetReserve ? preset.reserveId : ""),
    earnerId: transaction?.earner?.id ?? options.partnerId,
    /** Partner id, or COUPLE. */
    spenderId: spender && spender !== "couple" ? spender.id : spender ? COUPLE : options.partnerId,
    /** Once a Partner picks the Spender, a change of Category keeps it. */
    // An Income never had one, so turning it into an Expense gets the default.
    spenderChosen: transaction?.kind === "expense",
    date: transaction?.date ?? day,
    period: transaction?.period ?? periodOf(day),
    description: transaction?.description ?? "",
  };
}

export type DraftValues = ReturnType<typeof initialValues>;

/**
 * The state and rules shared by every way of recording or editing a
 * Transaction: quick-add, the edit page, and the desktop rows. Saving goes
 * through the same Server Actions, so validation and messages are the same.
 */
export function useTransactionDraft(
  options: FormOptions,
  transaction?: Transaction,
  /** For a new Transaction: the kind and Reserve to start on. */
  preset?: DraftPreset,
) {
  const [values, setValues] = useState(() =>
    initialValues(options, transaction, options.today, preset),
  );

  // A Reserve card's shortcut can arrive while the form is already open (the
  // desktop entry row): switch to it, keeping whatever else was typed.
  const presetKey = preset && `${preset.kind}:${preset.reserveId}`;
  const [appliedPreset, setAppliedPreset] = useState(presetKey);
  if (presetKey !== appliedPreset) {
    setAppliedPreset(presetKey);
    if (preset && !transaction) {
      const { kind, reserveId } = initialValues(options, undefined, options.today, preset);
      setValues((v) => ({ ...v, kind, reserveId }));
    }
  }
  const [failure, setFailure] = useState<DraftFailure | null>(null);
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

  const set = <K extends keyof DraftValues>(key: K, value: DraftValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const changeDate = (date: string) =>
    // A new date puts the Transaction back in that date's Period.
    setValues((v) => ({ ...v, date, period: isDate(date) ? periodOf(date) : v.period }));

  const changeCategory = (categoryId: string) =>
    setValues((v) => {
      const category = options.categories.find((c) => c.id === categoryId);
      if (v.spenderChosen || !category) return { ...v, categoryId };
      return { ...v, categoryId, spenderId: defaultSpender(category, options.partnerId) ?? COUPLE };
    });

  const chooseSpender = (spenderId: string) =>
    setValues((v) => ({ ...v, spenderId, spenderChosen: true }));

  // The active Categories, plus an archived one the Transaction already has.
  const categories: ComboboxCategory[] = [...options.categories];
  const current = transaction?.category;
  if (current && !categories.some((c) => c.id === current.id)) categories.push(current);

  // The active Reserves, plus an archived one the Transaction already has.
  const reserves: PickerItem[] = [...options.reserves];
  const currentReserve = transaction?.reserve;
  if (currentReserve && !reserves.some((r) => r.id === currentReserve.id)) {
    reserves.push(currentReserve);
  }

  const activeCategoryIds = new Set(options.categories.map((c) => c.id));
  const suggestions =
    values.kind === "expense"
      ? suggestDescriptions(options.suggestions, values.description, activeCategoryIds)
      : [];

  const basePeriod = isDate(values.date) ? periodOf(values.date) : periodOf(day);
  // Nothing is filed before the Opening balance's Period: it already counts it.
  const firstPeriod = periodOf(options.openingDate);
  const periods = [-1, 0, 1]
    .map((by) => shiftPeriod(basePeriod, by))
    .filter((period) => period >= firstPeriod);

  /**
   * Back to an empty draft for the next entry, keeping the date and the kind,
   * Guardar or Resgatar included. The Reserve is cleared like the Category.
   */
  const resetForNext = () => {
    const now = syncDay();
    setValues((v) => {
      const date = isDate(v.date) ? v.date : now;
      return { ...initialValues(options, undefined, now), kind: v.kind, date, period: periodOf(date) };
    });
  };

  /** Discards changes, back to the Transaction as stored. */
  const discard = () => {
    setValues(initialValues(options, transaction, syncDay()));
    setFailure(null);
  };

  /**
   * Saves the draft. A new Transaction is confirmed with "Desfazer"; then
   * `onSaved` runs with the saved id and Period.
   */
  const save = (onSaved?: (id: string, period: string) => void) => {
    const input: TransactionInput = {
      kind: values.kind,
      amount: amountText(values.amount),
      refund: values.refund,
      date: values.date,
      period: values.period,
      description: values.description,
      categoryId: values.categoryId,
      reserveId: values.reserveId,
      earnerId: values.earnerId,
      spenderId: values.spenderId,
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
        const saved = result.id;
        toast.success("Transação salva", {
          action: { label: "Desfazer", onClick: () => undo(saved) },
        });
      }
      onSaved?.(result.id, result.period);
    });
  };

  return {
    values,
    set,
    changeDate,
    changeCategory,
    chooseSpender,
    categories,
    reserves,
    suggestions,
    periods,
    day,
    failure,
    setFailure,
    pending,
    save,
    resetForNext,
    discard,
    invalid: (field: TransactionField) => failure?.field === field || undefined,
  };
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
