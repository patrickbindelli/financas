import { Suspense } from "react";

import { today } from "@/lib/dates/dates";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { OpeningBalanceSetup } from "../_opening-balance/opening-balance-setup";
import { loadFormOptions } from "../_transactions/options";
import { TransactionForm } from "../_transactions/transaction-form";

/** Quick-add, full screen: what the installed app opens on. */
export default function AddPage() {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8 *:max-w-xl">
      <h1 className="text-2xl font-semibold">Adicionar</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando…</p>}>
        <QuickAdd />
      </Suspense>
    </main>
  );
}

async function QuickAdd() {
  const options = await loadFormOptions(await createSupabaseServerClient());
  if (!options) return <OpeningBalanceSetup today={today()} />;
  return <TransactionForm options={options} />;
}
