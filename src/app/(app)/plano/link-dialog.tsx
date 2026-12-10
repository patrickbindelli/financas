"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { CategoryChip, ReserveChip } from "@/components/category-chip";
import { SignedAmount } from "@/components/signed-amount";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDayMonth, formatPeriod } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import { itemName, type PlanEntry } from "@/lib/plan/plan";
import { describeTransaction } from "@/lib/transactions/display";
import type { Transaction } from "@/lib/transactions/transactions";

import { linkAction, linkCandidatesAction } from "./actions";

/**
 * "Vincular": the recorded Transactions of the item's Period that could fulfil
 * it and aren't linked yet. Choosing one links it.
 */
export function LinkDialog({
  item,
  open,
  onOpenChange,
}: {
  item: PlanEntry;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Vincular &ldquo;{itemName(item)}&rdquo;</DialogTitle>
          <DialogDescription>
            Escolha a transação de {formatPeriod(item.period)} que cumpre este item.
          </DialogDescription>
        </DialogHeader>
        {open && <Candidates item={item} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Candidates({ item, onDone }: { item: PlanEntry; onDone: () => void }) {
  const [candidates, setCandidates] = useState<Transaction[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let current = true;
    linkCandidatesAction(item.id)
      .then((found) => current && setCandidates(found))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [item.id]);

  const choose = (transactionId: string) =>
    startTransition(async () => {
      try {
        const result = await linkAction(item.id, transactionId);
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast("Item vinculado");
        onDone();
      } catch {
        toast.error(messages.offline);
      }
    });

  if (failed) return <p className="text-sm text-destructive">{messages.offline}</p>;
  if (!candidates) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  if (candidates.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nenhuma transação deste período pode cumprir este item. Use &ldquo;Registrar&rdquo; para
        lançá-la.
      </p>
    );
  }
  return (
    <ul className="-mx-2 flex max-h-96 flex-col overflow-y-auto">
      {candidates.map((t) => (
        <li key={t.id}>
          <button
            type="button"
            disabled={pending}
            onClick={() => choose(t.id)}
            className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:opacity-50"
          >
            <span className="w-12 shrink-0 text-xs text-muted-foreground">
              {formatDayMonth(t.date)}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate font-medium">{describeTransaction(t)}</span>
              {t.category ? (
                <CategoryChip category={t.category} archived={t.category.archived} className="self-start" />
              ) : t.reserve ? (
                <ReserveChip reserve={t.reserve} archived={t.reserve.archived} className="self-start" />
              ) : null}
            </span>
            <SignedAmount amount={t.amount} kind={t.kind} className="shrink-0" />
          </button>
        </li>
      ))}
    </ul>
  );
}
