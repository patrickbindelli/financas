"use client";

import { Ellipsis, Pencil, Plus, Trash2 } from "lucide-react";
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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { messages } from "@/lib/messages";
import type { BudgetEntry } from "@/lib/plan/plan";

import { deleteBudgetAction } from "./actions";
import { BudgetDialog, type PlanOptions } from "./item-dialog";

/** Matches Tailwind's `md`, where the desktop layout starts. */
const DESKTOP = "(min-width: 48rem)";

/**
 * "Lançar": the Transaction form as an Expense in the Budget's Category,
 * counting toward its Period. On quick-add, or the desktop entry row.
 */
export function LaunchButton({ budget }: { budget: BudgetEntry }) {
  const router = useRouter();
  const launch = () => {
    const desktop = window.matchMedia(DESKTOP).matches;
    router.push(
      desktop ? `/transacoes?novo=1&orcamento=${budget.id}` : `/adicionar?orcamento=${budget.id}`,
    );
  };
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={launch}
      aria-label={`Lançar gasto em ${budget.category.name}`}
    >
      <Plus />
      Lançar
    </Button>
  );
}

/** A Budget's Editar and Excluir, behind "⋯". */
export function BudgetMenu({ budget, options }: { budget: BudgetEntry; options: PlanOptions }) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pending, startTransition] = useTransition();
  const name = budget.category.name;

  const remove = () =>
    startTransition(async () => {
      try {
        const result = await deleteBudgetAction(budget.id);
        if (result.ok) {
          toast("Orçamento excluído");
          setDeleting(false);
        } else toast.error(result.error);
      } catch {
        toast.error(messages.offline);
      }
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Ações do orçamento de ${name}`}
              disabled={pending}
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <Pencil />
            Editar
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={() => setDeleting(true)}>
            <Trash2 />
            Excluir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <BudgetDialog
        period={budget.period}
        options={options}
        budget={budget}
        open={editing}
        onOpenChange={setEditing}
      />
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogTitle>Excluir o orçamento de &ldquo;{name}&rdquo;?</AlertDialogTitle>
          <AlertDialogDescription>Os gastos lançados nesta categoria continuam.</AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" />}>Cancelar</AlertDialogClose>
            <Button variant="destructive" disabled={pending} onClick={remove}>
              Excluir
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
