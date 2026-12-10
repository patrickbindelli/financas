import { Suspense } from "react";

import { today } from "@/lib/dates/dates";
import { withPartner } from "@/db/with-partner";

import { OpeningBalanceSetup } from "../_opening-balance/opening-balance-setup";
import { loadFormOptions, loadPlanPreset } from "../_transactions/options";
import { presetFrom } from "../_transactions/preset";
import { TransactionForm } from "../_transactions/transaction-form";

/**
 * Quick-add, full screen: what the installed app opens on. A Reserve card's
 * shortcut adds `?reserva=<id>&tipo=guardar|resgatar`, and a Planned item's
 * "Registrar" adds `?plano=<id>`.
 */
export default function AddPage({ searchParams }: PageProps<"/adicionar">) {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8 *:max-w-xl">
      <h1 className="text-2xl font-semibold">Adicionar</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando…</p>}>
        <QuickAdd searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function QuickAdd({ searchParams }: { searchParams: PageProps<"/adicionar">["searchParams"] }) {
  const { reserva, tipo, plano } = await searchParams;
  const [options, planned] = await withPartner((db, partner) =>
    Promise.all([loadFormOptions(db, partner), loadPlanPreset(db, plano)]),
  );
  if (!options) return <OpeningBalanceSetup today={today()} />;
  return <TransactionForm options={options} preset={planned ?? presetFrom(reserva, tipo)} />;
}
