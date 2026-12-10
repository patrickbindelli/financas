import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ReserveChip } from "@/components/category-chip";
import { SignedAmount } from "@/components/signed-amount";
import { formatDate } from "@/lib/dates/dates";
import { formatBRL } from "@/lib/money/money";
import { getOpeningBalance } from "@/lib/opening-balance/opening-balance";
import { getReserve, historyOf, type ReserveHistoryEntry } from "@/lib/reserves/reserves";
import { withPartner } from "@/db/with-partner";

import { ReserveShortcuts } from "../reserve-shortcuts";
import { AdjustBalance } from "./adjust-balance";
import { AdjustmentActions } from "./adjustment-actions";
import { ReserveMenu } from "./reserve-menu";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ReservePage({ params }: PageProps<"/reservas/[id]">) {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8">
      <Link
        href="/reservas"
        className="flex items-center gap-1 self-start text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        Reservas
      </Link>
      <Suspense fallback={<p className="text-muted-foreground">Carregando…</p>}>
        <ReserveView params={params} />
      </Suspense>
    </main>
  );
}

async function ReserveView({ params }: { params: PageProps<"/reservas/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return withPartner(async (db) => {
    const [found, opening] = await Promise.all([getReserve(db, id), getOpeningBalance(db)]);
    // A Reserve can only exist once there is an Opening balance.
    if (!found || !opening) notFound();
    const { reserve, entries } = found;
    const archived = reserve.archivedAt !== null;
    const lines = historyOf(reserve.startingBalance, entries);

    return (
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <section
          aria-labelledby="reserve-name"
          className="flex flex-col gap-4 rounded-xl p-4 ring-1 ring-foreground/10 lg:sticky lg:top-6"
        >
          <div className="flex items-start justify-between gap-2">
            <h1 id="reserve-name" className="text-2xl font-semibold">
              <ReserveChip reserve={reserve} archived={archived} className="text-base" />
            </h1>
            <ReserveMenu reserve={reserve} />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-muted-foreground">Saldo</span>
            <SignedAmount amount={reserve.balance} kind="plain" className="text-3xl font-semibold" />
          </div>
          {!archived && (
            <div className="flex flex-wrap gap-2">
              <AdjustBalance reserveId={reserve.id} balance={reserve.balance} openingDate={opening.date} />
              <ReserveShortcuts reserveId={reserve.id} name={reserve.name} />
            </div>
          )}
        </section>

        <section aria-labelledby="reserve-history" className="flex flex-col gap-2">
          <h2 id="reserve-history" className="text-sm font-medium text-muted-foreground">
            Histórico
          </h2>
          <ol className="flex flex-col rounded-xl ring-1 ring-foreground/10">
            {lines.map((line) =>
              line.kind === "starting" ? (
                <HistoryItem
                  key="starting"
                  label="Saldo de partida"
                  detail="Antes de usarem o app"
                  amount={<SignedAmount amount={line.amount} kind="plain" />}
                  balance={line.balance}
                />
              ) : (
                <EntryItem
                  key={line.id}
                  entry={line}
                  balance={line.balance}
                  editable={!archived}
                  openingDate={opening.date}
                />
              ),
            )}
          </ol>
        </section>
      </div>
    );
  });
}

function EntryItem({
  entry,
  balance,
  editable,
  openingDate,
}: {
  entry: ReserveHistoryEntry;
  balance: number;
  editable: boolean;
  openingDate: string;
}) {
  const date = formatDate(entry.date);
  if (entry.kind === "adjustment") {
    return (
      <HistoryItem
        label={entry.amount > 0 ? "Rendimento" : "Perda"}
        detail={`${date} · ${entry.recorder.name}`}
        amount={<SignedAmount amount={entry.amount} kind="reserve" adjustment />}
        balance={balance}
        actions={
          editable && (
            <AdjustmentActions
              adjustment={{ id: entry.id, amount: entry.amount, date: entry.date }}
              openingDate={openingDate}
            />
          )
        }
      />
    );
  }
  const contribution = entry.kind === "contribution";
  return (
    <HistoryItem
      label={entry.description ?? (contribution ? "Guardado" : "Resgatado")}
      detail={`${date} · ${contribution ? "Guardado" : "Resgatado"} por ${entry.recorder.name}`}
      href={`/transacoes/${entry.id}`}
      amount={
        <SignedAmount amount={contribution ? entry.amount : -entry.amount} kind="reserve" />
      }
      balance={balance}
    />
  );
}

function HistoryItem({
  label,
  detail,
  amount,
  balance,
  href,
  actions,
}: {
  label: string;
  detail: string;
  amount: React.ReactNode;
  balance: number;
  href?: string;
  actions?: React.ReactNode;
}) {
  const body = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{label}</span>
        <span className="text-xs text-muted-foreground">{detail}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="font-medium">{amount}</span>
        <span className="text-xs tabular-nums text-muted-foreground">
          <span className="sr-only">Saldo depois: </span>
          {formatBRL(balance)}
        </span>
      </span>
    </>
  );
  return (
    <li className="flex items-center gap-2 border-b px-3 py-2 last:border-b-0">
      {href ? (
        <Link href={href} className="flex min-w-0 flex-1 items-center gap-3 rounded-md hover:underline">
          {body}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
      )}
      {actions}
    </li>
  );
}

