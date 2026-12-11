import { ArrowRight, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useId } from "react";

import { ReserveChip } from "@/components/category-chip";
import { SignedAmount } from "@/components/signed-amount";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CashWindow, CashWindows } from "@/lib/cash-windows/cash-windows";
import { type CalendarDate, formatDayMonth } from "@/lib/dates/dates";
import { formatBRL } from "@/lib/money/money";
import { itemName, itemState, type PlanEntry, type PlannedItemKind } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

import type { PlanOptions } from "./item-dialog";
import { ItemMenu, RegisterButton } from "./item-menu";
import { QuickRecord } from "./quick-record";
import { BADGE, StateBadge } from "./state-badge";

// Cash windows on the home page and in the Plan's "Por salário" view. See
// openspec/specs/cash-windows/spec.md.

type Windows = CashWindows<PlanEntry>;

/** The link to the "Por salário" view. */
export const BY_SALARY_HREF = "/plano?visao=salario";

/**
 * Today's window on the home page: what to pay before the next payday, the
 * Free cash until then, and a warning when a later window is short.
 */
export function CashWindowCard({ result, today }: { result: Windows; today: CalendarDate }) {
  const id = useId();
  const [first, ...later] = result.windows;
  // A shortfall carries forward, so a later window repeats today's: warn only
  // when it's short by more.
  const short = later.find((w) => w.missing > first.missing);
  const end = formatDayMonth(first.end);
  return (
    <Card role="region" aria-labelledby={id}>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle id={id}>Pagar até {end}</CardTitle>
        <Link href={BY_SALARY_HREF} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          Ver por salário
          <ArrowRight />
        </Link>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {first.outflows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nada a pagar até {end}.</p>
        ) : (
          <ul className="flex flex-col divide-y">
            {first.outflows.map((item) => (
              <OutflowRow key={item.id} item={item} today={today} compact />
            ))}
          </ul>
        )}
        <WindowFooter window={first} />
        {short && (
          <p className="flex items-center gap-1.5 text-sm font-medium text-late">
            <TriangleAlert aria-hidden className="size-4 shrink-0" />
            Faltam {formatBRL(short.missing)} a partir de {formatDayMonth(short.start)}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * "Por salário": the Late incomes not counted, then every Cash window with its
 * incomes, its bills and contributions, and its Free cash or what it's missing.
 */
export function CashWindowsView({
  result,
  today,
  options,
}: {
  result: Windows;
  today: CalendarDate;
  options: PlanOptions;
}) {
  return (
    <div className="flex flex-col gap-6">
      {result.uncounted.length > 0 && <Uncounted items={result.uncounted} />}
      {result.windows.map((window) => (
        <WindowCard
          key={window.start}
          window={window}
          today={today}
          options={options}
          postpone={result.postpone}
        />
      ))}
    </div>
  );
}

function Uncounted({ items }: { items: PlanEntry[] }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
      <p>Não recebida – não contada:</p>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span>
              {itemName(item)}, prevista para {formatDayMonth(item.date)}
            </span>
            <SignedAmount amount={item.amount} kind="plain" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function WindowCard({
  window,
  today,
  options,
  postpone,
}: {
  window: CashWindow<PlanEntry>;
  today: CalendarDate;
  options: PlanOptions;
  postpone: Map<string, CalendarDate>;
}) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-3 rounded-xl p-4 ring-1 ring-foreground/10"
    >
      <header className="flex flex-col gap-1">
        <h2 id={id} className="font-medium">
          {formatDayMonth(window.start)} – {formatDayMonth(window.end)}
        </h2>
        {window.incomes.length > 0 && (
          <ul className="flex flex-col gap-0.5 text-sm text-done">
            {window.incomes.map((income) => (
              <li key={income.id} className="flex flex-wrap items-baseline gap-x-2">
                <span>+ {itemName(income)}</span>
                <SignedAmount amount={income.amount} kind="plain" />
              </li>
            ))}
          </ul>
        )}
      </header>
      {window.outflows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nada a pagar nem guardar.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {window.outflows.map((item) => (
            <OutflowRow
              key={item.id}
              item={item}
              today={today}
              options={options}
              postponeTo={postpone.get(item.id)}
            />
          ))}
        </ul>
      )}
      <WindowFooter window={window} />
    </section>
  );
}

/** "Livre até dd/mm", or "Faltam R$ X" when the window is short. */
function WindowFooter({ window }: { window: CashWindow<PlanEntry> }) {
  const id = useId();
  if (window.missing > 0) {
    return (
      <p className="flex items-center gap-1.5 border-t pt-3 text-sm font-medium text-late">
        <TriangleAlert aria-hidden className="size-4 shrink-0" />
        Faltam {formatBRL(window.missing)}
      </p>
    );
  }
  return (
    <div className="flex items-baseline justify-between gap-3 border-t pt-3 text-sm">
      <span id={id} className="text-muted-foreground">
        Livre até {formatDayMonth(window.end)}
      </span>
      <span aria-labelledby={id} className="font-semibold">
        <SignedAmount amount={window.free} kind="plain" />
      </span>
    </div>
  );
}

const DATE_LABEL: Record<PlannedItemKind, string> = {
  income: "Previsto para",
  bill: "Pagar até",
  contribution: "Previsto para",
};

/**
 * A bill or contribution in a window, with its quick recording. `compact`
 * (the home card) shows only the "Atrasada" badge, and no "⋯" menu.
 */
function OutflowRow({
  item,
  today,
  options,
  postponeTo,
  compact = false,
}: {
  item: PlanEntry;
  today: CalendarDate;
  options?: PlanOptions;
  postponeTo?: CalendarDate;
  compact?: boolean;
}) {
  const state = itemState(item, today);
  // With its Category or Reserve archived, an item needs the full form.
  const archived = Boolean(item.category?.archived || item.reserve?.archived);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-40 flex-1 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {item.kind === "contribution" && item.reserve ? (
            <ReserveChip reserve={item.reserve} archived={item.reserve.archived} />
          ) : (
            <span className="truncate font-medium">{itemName(item)}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            {DATE_LABEL[item.kind]} {formatDayMonth(item.date)}
          </span>
          {(!compact || state === "late") && <StateBadge kind={item.kind} state={state} />}
          {postponeTo && (
            <span className={cn(BADGE, "bg-pending/15 text-pending")}>
              Adiar para {formatDayMonth(postponeTo)}
            </span>
          )}
        </div>
      </div>
      <SignedAmount amount={item.amount} kind="plain" className="text-sm font-medium" />
      <div className="ml-auto flex items-center gap-1">
        {archived ? <RegisterButton item={item} /> : <QuickRecord item={item} />}
        {options && <ItemMenu item={item} options={options} />}
      </div>
    </li>
  );
}
