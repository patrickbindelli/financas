"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import type { Transaction } from "@/lib/transactions/transactions";

import { DeleteTransaction } from "../../_transactions/delete-transaction";
import { type FormOptions, TransactionForm } from "../../_transactions/transaction-form";

const listOf = (period: string) => `/transacoes?periodo=${period.slice(0, 7)}`;

export function EditTransaction({
  transaction,
  options,
}: {
  transaction: Transaction;
  options: FormOptions;
}) {
  const router = useRouter();
  return (
    <TransactionForm
      options={options}
      transaction={transaction}
      onSaved={(_, period) => router.push(listOf(period))}
      footer={
        <DeleteTransaction
          transactionId={transaction.id}
          onDeleted={() => router.push(listOf(transaction.period))}
          trigger={
            <Button type="button" variant="destructive" size="lg">
              <Trash2 />
              Excluir
            </Button>
          }
        />
      }
    />
  );
}
