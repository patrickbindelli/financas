"use client";

import { type ReactElement, useState, useTransition } from "react";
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

import { deleteTransactionAction } from "./actions";

/** Deletes a Transaction for good, after confirming. */
export function DeleteTransaction({
  transactionId,
  trigger,
  onDeleted,
}: {
  transactionId: string;
  trigger: ReactElement;
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const remove = () =>
    startTransition(async () => {
      try {
        const result = await deleteTransactionAction(transactionId);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setOpen(false);
        toast("Transação excluída");
        onDeleted?.();
      } catch {
        toast.error(messages.offline);
      }
    });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={trigger} />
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
