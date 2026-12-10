import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense, useId } from "react";

import { ReserveChip } from "@/components/category-chip";
import { SignedAmount } from "@/components/signed-amount";
import { Button } from "@/components/ui/button";
import { today } from "@/lib/dates/dates";
import { sum } from "@/lib/money/money";
import { getOpeningBalance } from "@/lib/opening-balance/opening-balance";
import { listReserves, type Reserve } from "@/lib/reserves/reserves";
import { withPartner } from "@/db/with-partner";

import { OpeningBalanceSetup } from "../_opening-balance/opening-balance-setup";
import { ReserveDialog } from "./reserve-dialog";
import { ReserveShortcuts } from "./reserve-shortcuts";

export default function ReservesPage({ searchParams }: PageProps<"/reservas">) {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8">
      <Suspense
        fallback={
          <>
            <h1 className="text-2xl font-semibold">Reservas</h1>
            <p className="text-muted-foreground">Carregando…</p>
          </>
        }
      >
        <Reserves searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function NewReserveButton() {
  return (
    <ReserveDialog
      trigger={
        <Button>
          <Plus />
          Nova reserva
        </Button>
      }
    />
  );
}

async function Reserves({ searchParams }: { searchParams: PageProps<"/reservas">["searchParams"] }) {
  const { arquivadas } = await searchParams;
  return withPartner(async (db) => {
    const [opening, { active, archived }] = await Promise.all([getOpeningBalance(db), listReserves(db)]);

    if (!opening) {
      return (
        <>
          <h1 className="text-2xl font-semibold">Reservas</h1>
          <OpeningBalanceSetup today={today()} />
        </>
      );
    }

    const showArchived = arquivadas === "1";
    const header = (
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Reservas</h1>
        <NewReserveButton />
      </div>
    );

    if (active.length === 0 && archived.length === 0) {
      return (
        <>
          <h1 className="text-2xl font-semibold">Reservas</h1>
          <section className="flex max-w-xl flex-col items-start gap-3 rounded-xl p-6 ring-1 ring-foreground/10">
            <h2 className="font-medium">Separe dinheiro para o que importa</h2>
            <p className="text-sm text-muted-foreground">
              Uma reserva é um dinheiro que vocês separam da conta do casal: a caixinha, a reserva
              de emergência, os investimentos. &ldquo;Guardar&rdquo; tira da conta e põe na reserva;
              &ldquo;Resgatar&rdquo; traz de volta. O que vocês guardam sai da sobra do período, mas
              não conta como despesa.
            </p>
            <NewReserveButton />
          </section>
        </>
      );
    }

    return (
      <>
        {header}
        <div className="flex items-baseline justify-between gap-4 rounded-xl p-4 ring-1 ring-foreground/10">
          <span className="text-sm text-muted-foreground">Total nas reservas</span>
          <SignedAmount
            amount={sum(active.map((r) => r.balance))}
            kind="plain"
            className="text-xl font-semibold"
          />
        </div>

        {active.length === 0 ? (
          <p className="text-muted-foreground">Nenhuma reserva ativa.</p>
        ) : (
          <ReserveCards reserves={active} />
        )}

        {archived.length > 0 && (
          <div>
            <Link
              href={showArchived ? "/reservas" : "/reservas?arquivadas=1"}
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {showArchived ? "Ocultar arquivadas" : `Mostrar arquivadas (${archived.length})`}
            </Link>
          </div>
        )}
        {showArchived && archived.length > 0 && <ArchivedReserves reserves={archived} />}
      </>
    );
  });
}

function ReserveCards({ reserves }: { reserves: Reserve[] }) {
  return (
    <ul aria-label="Reservas ativas" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {reserves.map((reserve) => (
        <li
          key={reserve.id}
          aria-label={reserve.name}
          className="flex flex-col gap-4 rounded-xl p-4 ring-1 ring-foreground/10"
        >
          <Link
            href={`/reservas/${reserve.id}`}
            className="flex flex-col gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <ReserveChip reserve={reserve} className="self-start text-sm" />
            <SignedAmount amount={reserve.balance} kind="plain" className="text-2xl font-semibold" />
          </Link>
          <ReserveShortcuts reserveId={reserve.id} name={reserve.name} />
        </li>
      ))}
    </ul>
  );
}

function ArchivedReserves({ reserves }: { reserves: Reserve[] }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-sm font-medium text-muted-foreground">
        Arquivadas
      </h2>
      <ul className="flex flex-col rounded-xl ring-1 ring-foreground/10">
        {reserves.map((reserve) => (
          <li key={reserve.id} className="border-b last:border-b-0">
            <Link
              href={`/reservas/${reserve.id}`}
              className="flex min-h-11 items-center gap-3 px-3 py-1.5 hover:bg-muted/50"
            >
              <ReserveChip reserve={reserve} archived className="text-sm" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
