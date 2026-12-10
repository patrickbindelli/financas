import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { withPartner } from "@/db/with-partner";
import { getTransaction } from "@/lib/transactions/transactions";

import { loadFormOptions } from "../../_transactions/options";
import { EditTransaction } from "./edit-transaction";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditTransactionPage({ params }: PageProps<"/transacoes/[id]">) {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8 *:max-w-xl">
      <Link
        href="/transacoes"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        Transações
      </Link>
      <h1 className="text-2xl font-semibold">Editar transação</h1>
      <Suspense fallback={<p className="text-muted-foreground">Carregando…</p>}>
        <Edit params={params} />
      </Suspense>
    </main>
  );
}

async function Edit({ params }: { params: PageProps<"/transacoes/[id]">["params"] }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  return withPartner(async (db, partner) => {
    const [transaction, options] = await Promise.all([getTransaction(db, id), loadFormOptions(db, partner)]);
    // Every Transaction comes after the Opening balance, so options exist when it does.
    if (!transaction || !options) notFound();
    return (
      <>
        <p className="-mt-4 text-sm text-muted-foreground">
          Lançado por {transaction.recorder.name}
        </p>
        <EditTransaction transaction={transaction} options={options} />
      </>
    );
  });
}
