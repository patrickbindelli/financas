"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { messages } from "@/lib/messages";
import type { Transaction } from "@/lib/transactions/transactions";

import { deleteTransactionAction } from "../../_transactions/actions";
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
      footer={<DeleteButton transaction={transaction} />}
    />
  );
}

/** "Excluir", after confirming. Deleting is permanent. */
function DeleteButton({ transaction }: { transaction: Transaction }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      try {
        const result = await deleteTransactionAction(transaction.id);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setOpen(false);
        toast("Transação excluída");
        router.push(listOf(transaction.period));
      } catch {
        toast.error(messages.offline);
      }
    });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={<Button type="button" variant="destructive" size="lg" />}>
        <Trash2 />
        Excluir
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogTitle>Excluir esta transação?</AlertDialogTitle>
        <AlertDialogDescription>
          Ela sai de todas as listas e totais. Não dá para desfazer.
        </AlertDialogDescription>
        <AlertDialogFooter>
          <AlertDialogClose render={<Button variant="outline" />}>Cancelar</AlertDialogClose>
          <Button variant="destructive" disabled={pending} onClick={remove}>
            Excluir
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
