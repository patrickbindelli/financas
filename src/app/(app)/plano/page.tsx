import Link from "next/link";
import { Suspense, useId } from "react";

import { CategoryChip, ReserveChip } from "@/components/category-chip";
import { Difference } from "@/components/difference";
import { PartnerAvatar } from "@/components/partner-avatar";
import { parsePeriod, PeriodStepper, periodParam } from "@/components/period-stepper";
import { SignedAmount } from "@/components/signed-amount";
import {
  type CalendarDate,
  formatDayMonth,
  formatPeriod,
  type Period,
  periodOf,
  shiftPeriod,
  today,
} from "@/lib/dates/dates";
import { formatBRL } from "@/lib/money/money";
import { getExpectedBalance, getOpeningBalance } from "@/lib/opening-balance/opening-balance";
import {
  budgetDifference,
  budgetLeft,
  type BudgetEntry,
  copyChoices,
  difference,
  differenceTone,
  isEditable,
  itemName,
  itemState,
  listBudgets,
  listPlan,
  type PlanEntry,
  type PlannedItemKind,
  planSummary,
  projectedParts,
} from "@/lib/plan/plan";
import { listReserves } from "@/lib/reserves/reserves";
import { withPartner } from "@/db/with-partner";
import { loadCashWindows } from "@/lib/cash-windows/load";
import { categoriesByUse, getTotals, listPartners } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

import { OpeningBalanceSetup } from "../_opening-balance/opening-balance-setup";
import { BudgetMenu, LaunchButton } from "./budget-menu";
import { CashWindowsView } from "./cash-windows";
import { CopyDialog } from "./copy-dialog";
import { AddItemCard, type PlanOptions } from "./item-dialog";
import { ItemMenu, RegisterButton } from "./item-menu";
import { QuickRecord } from "./quick-record";
import { BADGE, StateBadge } from "./state-badge";

export default function PlanPage({ searchParams }: PageProps<"/plano">) {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8">
      <Suspense
        fallback={
          <>
            <h1 className="text-2xl font-semibold">Plano</h1>
            <p className="text-muted-foreground">Carregando…</p>
          </>
        }
      >
        <PlanView searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const TITLE: Record<PlannedItemKind, string> = {
  income: "Receitas",
  bill: "Contas",
  contribution: "Reservas",
};

async function PlanView({ searchParams }: { searchParams: PageProps<"/plano">["searchParams"] }) {
  const { periodo, visao } = await searchParams;
  return withPartner(async (db) => {
    const opening = await getOpeningBalance(db);
    if (!opening) {
      return (
        <>
          <h1 className="text-2xl font-semibold">Plano</h1>
          <OpeningBalanceSetup today={today()} />
        </>
      );
    }

    // Browsable as on the Transactions page: from the Opening balance's Period
    // to the one after the current.
    // One reading of the clock, so the date and its Period can't disagree.
    const date = today();
    const current = periodOf(date);
    const first = periodOf(opening.date);
    const last = shiftPeriod(current, 1);
    const asked = parsePeriod(periodo) ?? current;
    const period = asked < first ? first : asked > last ? last : asked;
    const editable = isEditable(period, current);
    // "Por salário" is offered on the Current Period only; elsewhere the
    // param is ignored.
    const bySalary = period === current && visao === "salario";

    const [items, budgets, totals, categories, reserves, partners, choices] = await Promise.all([
      listPlan(db, period),
      listBudgets(db, period),
      getTotals(db, period),
      categoriesByUse(db),
      listReserves(db),
      listPartners(db),
      editable ? copyChoices(db, period) : Promise.resolve([]),
    ]);
    const windows = bySalary
      ? await getExpectedBalance(db).then((expected) =>
          expected === null
            ? null
            : loadCashWindows(db, {
                today: date,
                current,
                expectedBalance: expected,
                currentItems: items,
              }),
        )
      : null;

    const options: PlanOptions = {
      categories: categories.map(({ id, name, color, icon }) => ({ id, name, color, icon })),
      budgetCategories: categories
        .filter(
          (c) =>
            c.kind === "variable" &&
            !c.isCardBill &&
            !budgets.some((budget) => budget.categoryId === c.id),
        )
        .map(({ id, name, color, icon }) => ({ id, name, color, icon })),
      reserves: reserves.active.map(({ id, name, color, icon }) => ({ id, name, color, icon })),
      partners,
      today: date,
    };
    const previous = shiftPeriod(period, -1);
    const section = (kind: PlannedItemKind, className: string) => (
      <PlanSection
        kind={kind}
        title={TITLE[kind]}
        items={items.filter((item) => item.kind === kind)}
        editable={editable}
        options={options}
        today={options.today}
        className={className}
      />
    );
    const href = (target: Period) => `/plano?periodo=${periodParam(target)}`;

    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">Plano</h1>
          {editable && choices.length > 0 && (
            <CopyDialog
              period={period}
              choices={choices}
              options={options}
              plannedReserveIds={items.flatMap((item) =>
                item.kind === "contribution" && item.reserveId ? [item.reserveId] : [],
              )}
            />
          )}
        </div>

        <PlanSummary
          period={period}
          previousHref={period > first ? href(previous) : null}
          nextHref={period < last ? href(shiftPeriod(period, 1)) : null}
          items={items}
          budgets={budgets}
          leftover={totals.leftover}
          editable={editable}
          viewToggle={period === current ? <ViewToggle bySalary={bySalary} /> : null}
        />

        {editable && <AddItemCard period={period} options={options} />}

        {bySalary ? (
          <>
            {items.length === 0 && budgets.length === 0 && (
              <EmptyPlan period={period} editable={editable} canCopy={choices.length > 0} />
            )}
            {windows ? (
              <CashWindowsView result={windows} today={options.today} options={options} />
            ) : (
              <p className="max-w-prose rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                Nada pendente nos planos de {formatPeriod(current)} e{" "}
                {formatPeriod(shiftPeriod(current, 1))}.
              </p>
            )}
          </>
        ) : items.length === 0 && budgets.length === 0 ? (
          <EmptyPlan period={period} editable={editable} canCopy={choices.length > 0} />
        ) : (
          // Bills and Budgets hold most of a month's Plan: on desktop they
          // take the wide column, and incomes stack over contributions in the
          // narrow one. On a phone the columns dissolve (`contents`) and the
          // groups go in order: incomes, bills, Budgets, contributions.
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              {section("bill", "order-2 lg:order-none")}
              <BudgetSection
                budgets={budgets}
                editable={editable}
                options={options}
                className="order-3 lg:order-none"
              />
            </div>
            <div className="contents lg:flex lg:flex-col lg:gap-6">
              {section("income", "order-1 lg:order-none")}
              {section("contribution", "order-4 lg:order-none")}
            </div>
          </div>
        )}
      </>
    );
  });
}

/**
 * The Current Period's two views: grouped by kind, or by Cash window. Links
 * styled as a segmented control.
 */
function ViewToggle({ bySalary }: { bySalary: boolean }) {
  const option = (label: string, href: string, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "rounded-md px-3 py-1 text-sm font-medium transition-colors",
        active
          ? "bg-background text-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav aria-label="Visão do plano" className="flex w-fit gap-1 self-center rounded-lg bg-muted p-1">
      {option("Por tipo", "/plano", !bySalary)}
      {option("Por salário", "/plano?visao=salario", bySalary)}
    </nav>
  );
}

/**
 * The Period stepper, with how the Projected leftover is reached for an
 * editable Plan: the Leftover so far, plus what's still to come in, minus
 * what's still to go out and what the Budgets have left. A past Plan shows its Leftover; its groups show
 * planned against actual.
 */
function PlanSummary({
  period,
  previousHref,
  nextHref,
  items,
  budgets,
  leftover,
  editable,
  viewToggle,
}: {
  period: Period;
  previousHref: string | null;
  nextHref: string | null;
  items: PlanEntry[];
  budgets: BudgetEntry[];
  leftover: number;
  editable: boolean;
  /** "Por tipo" | "Por salário", on the Current Period only. */
  viewToggle: React.ReactNode;
}) {
  const id = useId();
  const parts = projectedParts(leftover, items, budgets);
  return (
    <section
      aria-labelledby={`${id}-period`}
      className="flex flex-col gap-4 rounded-xl p-4 ring-1 ring-foreground/10 lg:flex-row lg:items-center lg:gap-8"
    >
      <PeriodStepper
        period={period}
        headingId={`${id}-period`}
        previousHref={previousHref}
        nextHref={nextHref}
      />
      {viewToggle}
      {(items.length > 0 || budgets.length > 0) &&
        (editable ? (
          <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-6">
            <Figure label="Sobra até agora" amount={parts.soFar} />
            <Figure label="+ A receber" amount={parts.toCome} kind="plain" />
            <Figure label="− A pagar" amount={parts.toPay} kind="plain" />
            <Figure label="− A guardar" amount={parts.toSetAside} kind="plain" />
            <Figure label="− A gastar" amount={parts.toSpend} kind="plain" />
            <Figure label="= Sobra prevista" amount={parts.projected} strong />
          </dl>
        ) : (
          <dl className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-6">
            <Figure label="Sobra" amount={leftover} strong />
          </dl>
        ))}
    </section>
  );
}

function Figure({
  label,
  amount,
  kind = "balance",
  strong = false,
}: {
  label: string;
  amount: number;
  kind?: "balance" | "plain";
  strong?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-0.5">
      <dt id={id} className="text-xs text-muted-foreground">
        {label}
      </dt>
      <dd aria-labelledby={id} className={cn("text-sm sm:text-base", strong && "font-semibold")}>
        <SignedAmount amount={amount} kind={kind} />
      </dd>
    </div>
  );
}

function EmptyPlan({
  period,
  editable,
  canCopy,
}: {
  period: Period;
  editable: boolean;
  canCopy: boolean;
}) {
  return (
    <div className="flex max-w-prose flex-col gap-2 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
      {editable ? (
        <>
          <p className="font-medium text-foreground">{formatPeriod(period)} ainda não tem plano.</p>
          <p>
            O plano lista o que vocês esperam para o período: as receitas e quando chegam, as
            contas e quando vencem, quanto gastar no dia a dia de cada categoria e quanto vai
            para cada reserva. Com ele, o app mostra a sobra prevista e o que ainda falta pagar.
          </p>
          <p>
            Adicione o primeiro item logo acima
            {canCopy && (
              <>
                , ou use &ldquo;Copiar do mês anterior&rdquo; para trazer os itens de{" "}
                {formatPeriod(shiftPeriod(period, -1))}
              </>
            )}
            .
          </p>
        </>
      ) : (
        <p>{formatPeriod(period)} não teve plano.</p>
      )}
    </div>
  );
}

const PENDING_LABEL: Record<PlannedItemKind, string> = {
  income: "Falta receber",
  bill: "Falta pagar",
  contribution: "Falta guardar",
};

/** A past Plan's items that never happened. */
const NEVER_LABEL: Record<PlannedItemKind, string> = {
  income: "Não recebida",
  bill: "Não paga",
  contribution: "Não guardada",
};

/**
 * A group of the Plan, with its planned total, what's still pending and the
 * Difference of its fulfilled items. For a past Plan: the fulfilled items'
 * planned total against what actually happened, with their Difference, and
 * apart from them what never happened.
 */
function PlanSection({
  kind,
  title,
  items,
  editable,
  options,
  today,
  className,
}: {
  kind: PlannedItemKind;
  title: string;
  items: PlanEntry[];
  editable: boolean;
  options: PlanOptions;
  today: CalendarDate;
  className?: string;
}) {
  const id = useId();
  const totals = planSummary(items)[kind];
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col gap-3 rounded-xl p-4 ring-1 ring-foreground/10", className)}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="font-medium">
          {title}
        </h2>
        {items.length > 0 && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {editable ? (
              <>
                <Total label="Planejado" amount={totals.planned} />
                <Total label={PENDING_LABEL[kind]} amount={totals.pending} />
              </>
            ) : (
              <>
                <Total label="Planejado" amount={totals.fulfilledPlanned} />
                <Total label="Real" amount={totals.actual} />
              </>
            )}
            <DifferenceTotal value={totals.difference} tone={differenceTone(kind, totals.difference)} />
            {!editable && totals.pending > 0 && (
              <Total label={NEVER_LABEL[kind]} amount={totals.pending} />
            )}
          </dl>
        )}
      </header>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nada planejado.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {items.map((item) => (
            <PlanRow key={item.id} item={item} editable={editable} options={options} today={today} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** A group's Difference in its header, or nothing when there is none. */
function DifferenceTotal({ value, tone }: { value: number; tone: ReturnType<typeof differenceTone> }) {
  const id = useId();
  if (value === 0) return null;
  return (
    <div className="flex items-baseline gap-1.5">
      <dt id={id} className="text-xs text-muted-foreground">
        Diferença
      </dt>
      <dd aria-labelledby={id} className="font-medium">
        <Difference value={value} tone={tone} />
      </dd>
    </div>
  );
}

function Total({ label, amount }: { label: string; amount: number }) {
  const id = useId();
  return (
    <div className="flex items-baseline gap-1.5">
      <dt id={id} className="text-xs text-muted-foreground">
        {label}
      </dt>
      <dd aria-labelledby={id} className="font-medium">
        <SignedAmount amount={amount} kind="plain" />
      </dd>
    </div>
  );
}

const DATE_LABEL: Record<PlannedItemKind, string> = {
  income: "Previsto para",
  bill: "Pagar até",
  contribution: "Previsto para",
};

const DONE_LABEL: Record<PlannedItemKind, string> = {
  income: "Recebido",
  bill: "Pago",
  contribution: "Guardado",
};

function PlanRow({
  item,
  editable,
  options,
  today,
}: {
  item: PlanEntry;
  editable: boolean;
  options: PlanOptions;
  today: CalendarDate;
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
          {item.kind === "bill" && item.category && (
            <CategoryChip category={item.category} archived={item.category.archived} />
          )}
          {item.kind === "income" && item.earner && (
            <PartnerAvatar partner={item.earner} size="sm" />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>
            {DATE_LABEL[item.kind]} {formatDayMonth(item.date)}
          </span>
          <StateBadge kind={item.kind} state={state} />
        </div>
      </div>
      <div className="flex flex-col items-end gap-0.5 text-sm">
        <SignedAmount amount={item.amount} kind="plain" className="font-medium" />
        {item.link && (
          <span className="flex items-baseline gap-2 text-xs">
            <Link
              href={`/transacoes/${item.link.transactionId}`}
              className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {DONE_LABEL[item.kind]} <SignedAmount amount={item.link.amount} kind="plain" />
            </Link>
            <ItemDifference item={item} />
          </span>
        )}
      </div>
      {editable && (
        <div className="ml-auto flex items-center gap-1">
          {!item.link && (archived ? <RegisterButton item={item} /> : <QuickRecord item={item} />)}
          <ItemMenu item={item} options={options} />
        </div>
      )}
    </li>
  );
}

function ItemDifference({ item }: { item: PlanEntry }) {
  const value = difference(item);
  if (value === null) return null;
  return <Difference value={value} tone={differenceTone(item.kind, value)} className="font-medium" />;
}

// Budgets ---------------------------------------------------------------------

/**
 * "Orçamentos": the Plan's Budgets by Category name, with the planned total
 * and what's left to spend, or, for a past Plan, what was spent and the
 * Difference.
 */
function BudgetSection({
  budgets,
  editable,
  options,
  className,
}: {
  budgets: BudgetEntry[];
  editable: boolean;
  options: PlanOptions;
  className?: string;
}) {
  const id = useId();
  const totals = planSummary([], budgets).budgets;
  return (
    <section
      aria-labelledby={id}
      className={cn("flex flex-col gap-3 rounded-xl p-4 ring-1 ring-foreground/10", className)}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={id} className="font-medium">
          Orçamentos
        </h2>
        {budgets.length > 0 && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <Total label="Planejado" amount={totals.planned} />
            {editable ? (
              <Total label="A gastar" amount={totals.left} />
            ) : (
              <>
                <Total label="Gasto" amount={totals.spent} />
                <DifferenceTotal
                  value={totals.difference}
                  tone={differenceTone("budget", totals.difference)}
                />
              </>
            )}
          </dl>
        )}
      </header>
      {budgets.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum orçamento.</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {budgets.map((budget) => (
            <BudgetRow key={budget.id} budget={budget} editable={editable} options={options} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * A Budget: its Category, a bar of spent against planned, and what's left or
 * how far over it went. A past one shows its Difference instead.
 */
function BudgetRow({
  budget,
  editable,
  options,
}: {
  budget: BudgetEntry;
  editable: boolean;
  options: PlanOptions;
}) {
  const left = budgetLeft(budget);
  const over = budget.spent - budget.amount;
  const share = Math.min(Math.max(budget.spent / budget.amount, 0), 1);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
      <div className="flex min-w-40 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <CategoryChip category={budget.category} archived={budget.category.archived} />
          {editable && over > 0 && (
            <span className={cn(BADGE, "bg-late/15 text-xs text-late")}>
              Estourado em {formatBRL(over)}
            </span>
          )}
        </div>
        <div
          role="progressbar"
          aria-label={`Gasto em ${budget.category.name}`}
          aria-valuemin={0}
          aria-valuemax={budget.amount}
          aria-valuenow={Math.min(Math.max(budget.spent, 0), budget.amount)}
          aria-valuetext={`${formatBRL(budget.spent)} de ${formatBRL(budget.amount)}`}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={cn("h-full rounded-full", over > 0 ? "bg-late" : "bg-done")}
            style={{ width: `${share * 100}%` }}
          />
        </div>
        <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {formatBRL(budget.spent)} de {formatBRL(budget.amount)}
            {editable && over <= 0 && <> · restam {formatBRL(left)}</>}
          </span>
          {!editable && (
            <Difference
              value={budgetDifference(budget)}
              tone={differenceTone("budget", budgetDifference(budget))}
              className="font-medium"
            />
          )}
        </div>
      </div>
      {editable && (
        <div className="ml-auto flex items-center gap-1">
          <LaunchButton budget={budget} />
          <BudgetMenu budget={budget} options={options} />
        </div>
      )}
    </li>
  );
}
