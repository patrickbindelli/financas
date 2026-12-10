import { Check } from "lucide-react";
import Link from "next/link";
import { Suspense, useId } from "react";

import { CategoryChip, ReserveChip } from "@/components/category-chip";
import { PartnerAvatar } from "@/components/partner-avatar";
import { parsePeriod, PeriodStepper, periodParam } from "@/components/period-stepper";
import { SignedAmount } from "@/components/signed-amount";
import {
  type CalendarDate,
  currentPeriod,
  formatDayMonth,
  formatPeriod,
  type Period,
  periodOf,
  shiftPeriod,
  today,
} from "@/lib/dates/dates";
import { getOpeningBalance } from "@/lib/opening-balance/opening-balance";
import {
  copyChoices,
  isEditable,
  itemName,
  itemState,
  listPlan,
  type PlanEntry,
  type PlannedItemKind,
  planSummary,
  projectedParts,
} from "@/lib/plan/plan";
import { listReserves } from "@/lib/reserves/reserves";
import { withPartner } from "@/db/with-partner";
import { categoriesByUse, getTotals, listPartners } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

import { OpeningBalanceSetup } from "../_opening-balance/opening-balance-setup";
import { CopyDialog } from "./copy-dialog";
import { AddItemCard, type PlanOptions } from "./item-dialog";
import { ItemMenu, RegisterButton } from "./item-menu";
import { QuickRecord } from "./quick-record";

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

const SECTIONS: { kind: PlannedItemKind; title: string }[] = [
  { kind: "income", title: "Receitas" },
  { kind: "bill", title: "Contas" },
  { kind: "contribution", title: "Reservas" },
];

async function PlanView({ searchParams }: { searchParams: PageProps<"/plano">["searchParams"] }) {
  const { periodo } = await searchParams;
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
    const current = currentPeriod();
    const first = periodOf(opening.date);
    const last = shiftPeriod(current, 1);
    const asked = parsePeriod(periodo) ?? current;
    const period = asked < first ? first : asked > last ? last : asked;
    const editable = isEditable(period, current);

    const [items, totals, categories, reserves, partners, choices] = await Promise.all([
      listPlan(db, period),
      getTotals(db, period),
      categoriesByUse(db),
      listReserves(db),
      listPartners(db),
      editable ? copyChoices(db, period) : Promise.resolve([]),
    ]);

    const options: PlanOptions = {
      categories: categories.map(({ id, name, color, icon }) => ({ id, name, color, icon })),
      reserves: reserves.active.map(({ id, name, color, icon }) => ({ id, name, color, icon })),
      partners,
      today: today(),
    };
    const previous = shiftPeriod(period, -1);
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
          leftover={totals.leftover}
          editable={editable}
        />

        {editable && <AddItemCard period={period} options={options} />}

        {items.length === 0 ? (
          <EmptyPlan period={period} editable={editable} canCopy={choices.length > 0} />
        ) : (
          // Bills hold most of a month's items: on desktop they take the wide
          // column, and incomes stack over contributions in the narrow one.
          <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start">
            {SECTIONS.map((section) => (
              <PlanSection
                key={section.kind}
                kind={section.kind}
                title={section.title}
                items={items.filter((item) => item.kind === section.kind)}
                editable={editable}
                options={options}
                today={options.today}
                className={PLACEMENT[section.kind]}
              />
            ))}
          </div>
        )}
      </>
    );
  });
}

const PLACEMENT: Record<PlannedItemKind, string> = {
  income: "lg:col-start-2 lg:row-start-1",
  bill: "lg:col-start-1 lg:row-start-1 lg:row-span-2",
  contribution: "lg:col-start-2 lg:row-start-2",
};

/**
 * The Period stepper, with how the Projected leftover is reached for an
 * editable Plan: the Leftover so far, plus what's still to come in, minus
 * what's still to go out. A past Plan shows its Leftover; its groups show
 * planned against actual.
 */
function PlanSummary({
  period,
  previousHref,
  nextHref,
  items,
  leftover,
  editable,
}: {
  period: Period;
  previousHref: string | null;
  nextHref: string | null;
  items: PlanEntry[];
  leftover: number;
  editable: boolean;
}) {
  const id = useId();
  const parts = projectedParts(leftover, items);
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
      {items.length > 0 &&
        (editable ? (
          <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-5">
            <Figure label="Sobra até agora" amount={parts.soFar} />
            <Figure label="+ A receber" amount={parts.toCome} kind="plain" />
            <Figure label="− A pagar" amount={parts.toPay} kind="plain" />
            <Figure label="− A guardar" amount={parts.toSetAside} kind="plain" />
            <Figure label="= Sobra prevista" amount={parts.projected} strong />
          </dl>
        ) : (
          <dl className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-5">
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
            contas e quando vencem, e quanto vai para cada reserva. Com ele, o app mostra a sobra
            prevista e o que ainda falta pagar.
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

/**
 * A group of the Plan, with its planned total and what's still pending, or,
 * for a past Plan, what actually happened.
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
          <dl className="flex gap-4 text-sm">
            <Total label="Planejado" amount={totals.planned} />
            {editable ? (
              <Total label={PENDING_LABEL[kind]} amount={totals.pending} />
            ) : (
              <Total label="Real" amount={totals.actual} />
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
          <Link
            href={`/transacoes/${item.link.transactionId}`}
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {DONE_LABEL[item.kind]} <SignedAmount amount={item.link.amount} kind="plain" />
          </Link>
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

const BADGE = "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-medium";

const DONE_BADGE: Record<PlannedItemKind, string> = {
  income: "Recebida",
  bill: "Paga",
  contribution: "Guardada",
};

const LATE_BADGE: Record<PlannedItemKind, string> = {
  income: "Não recebida",
  bill: "Atrasada",
  contribution: "",
};

function StateBadge({ kind, state }: { kind: PlannedItemKind; state: ReturnType<typeof itemState> }) {
  if (state === "fulfilled") {
    return (
      <span className={cn(BADGE, "bg-done/15 text-done")}>
        <Check aria-hidden className="size-3" />
        {DONE_BADGE[kind]}
      </span>
    );
  }
  if (state === "late") {
    return <span className={cn(BADGE, "bg-late/15 text-late")}>{LATE_BADGE[kind]}</span>;
  }
  return <span className={cn(BADGE, "bg-pending/15 text-pending")}>Pendente</span>;
}
