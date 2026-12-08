"use client";

import Link from "next/link";
import { useId } from "react";

import { formatDate } from "@/lib/dates/dates";
import { formatBRL } from "@/lib/money/money";
import type { Day } from "@/lib/transactions/display";
import type { Partner, Transaction } from "@/lib/transactions/transactions";

import type { FormOptions } from "../_transactions/use-transaction-draft";
import { TransactionRow } from "./transaction-row";
import { TransactionSummary } from "./transaction-summary";

/**
 * Transactions on a vertical timeline: a node per date with that day's
 * Expenses. Each Transaction is a link to its edit page on phones, and a row
 * edited in place from `md`.
 */
export function Timeline({
  days,
  partners,
  options,
  entry,
}: {
  days: Day<Transaction>[];
  partners: Partner[];
  /** The form choices, for editing in place on desktop. */
  options: FormOptions;
  /** The desktop entry row, above the first day. */
  entry?: React.ReactNode;
}) {
  return (
    <section
      aria-label="Lançamentos"
      className="relative flex flex-col gap-5 before:absolute before:top-2 before:bottom-2 before:left-[0.4375rem] before:w-px before:bg-border"
    >
      {entry && <div className="relative hidden pl-6 md:block">{entry}</div>}
      {days.map((day) => (
        <TimelineDay key={day.date} day={day}>
          {(t) => (
            <>
              <div className="md:hidden">
                <TransactionLink transaction={t} partners={partners} />
              </div>
              <div className="hidden md:block">
                <TransactionRow transaction={t} options={options} partners={partners} />
              </div>
            </>
          )}
        </TimelineDay>
      ))}
    </section>
  );
}

function TimelineDay({
  day,
  children,
}: {
  day: Day<Transaction>;
  children: (transaction: Transaction) => React.ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="relative flex flex-col gap-1 pl-6">
      <span
        aria-hidden
        className="absolute top-1.5 left-0 size-3.75 rounded-full border-2 border-background bg-muted-foreground/40"
      />
      <div className="flex items-baseline justify-between gap-3 pr-3">
        <h3 id={id} className="text-sm font-medium">
          {formatDate(day.date)}
        </h3>
        {day.expenses !== 0 && (
          <span className="text-xs text-muted-foreground tabular-nums">
            <span className="sr-only">Despesas do dia: </span>
            {formatBRL(day.expenses)}
          </span>
        )}
      </div>
      <ul className="flex flex-col">
        {day.transactions.map((t) => (
          <li key={t.id}>{children(t)}</li>
        ))}
      </ul>
    </section>
  );
}

function TransactionLink({
  transaction,
  partners,
}: {
  transaction: Transaction;
  partners: Partner[];
}) {
  return (
    <Link
      href={`/transacoes/${transaction.id}`}
      className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-muted/50"
    >
      <TransactionSummary transaction={transaction} partners={partners} />
    </Link>
  );
}

/** A short, read-only timeline, such as the latest Transactions on home. */
export function RecentTimeline({
  days,
  partners,
}: {
  days: Day<Transaction>[];
  partners: Partner[];
}) {
  return (
    <div
      className="relative flex flex-col gap-4 before:absolute before:top-2 before:bottom-2 before:left-[0.4375rem] before:w-px before:bg-border"
    >
      {days.map((day) => (
        <TimelineDay key={day.date} day={day}>
          {(t) => (
            <div className="flex items-center gap-3 px-3 py-1.5">
              <TransactionSummary transaction={t} partners={partners} />
            </div>
          )}
        </TimelineDay>
      ))}
    </div>
  );
}
