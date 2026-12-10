"use client";

import { Ellipsis, Link2, Link2Off, Pencil, Receipt, Trash2 } from "lucide-react";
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { messages } from "@/lib/messages";
import { itemName, type PlanEntry } from "@/lib/plan/plan";

import { deletePlannedItemAction, unlinkAction } from "./actions";
import { ItemDialog, type PlanOptions } from "./item-dialog";
import { LinkDialog } from "./link-dialog";

/** Matches Tailwind's `md`, where the desktop layout starts. */
const DESKTOP = "(min-width: 48rem)";

/** "Registrar": the Transaction form prefilled from the item, on quick-add or the desktop entry row. */
function useRecord(itemId: string) {
  const router = useRouter();
  return () => {
    const desktop = window.matchMedia(DESKTOP).matches;
    router.push(desktop ? `/transacoes?novo=1&plano=${itemId}` : `/adicionar?plano=${itemId}`);
  };
}

/** "Registrar" on a row whose Category or Reserve is archived, where the quick action can't record. */
export function RegisterButton({ item }: { item: PlanEntry }) {
  const record = useRecord(item.id);
  return (
    <Button variant="outline" size="sm" onClick={record} aria-label={`Registrar ${itemName(item)}`}>
      Registrar
    </Button>
  );
}

/**
 * An item's rarer actions in an editable Plan, behind "⋯": Registrar com
 * detalhes and Vincular while pending, Desvincular once fulfilled, and Editar
 * and Excluir always. The everyday one, "Pagar", "Receber" or "Guardar", sits
 * on the row.
 */
export function ItemMenu({ item, options }: { item: PlanEntry; options: PlanOptions }) {
  const record = useRecord(item.id);
  const [editing, setEditing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pending, startTransition] = useTransition();
  const name = itemName(item);

  const run = (action: () => Promise<{ ok: boolean; error?: string }>, done: string) =>
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) {
          toast(done);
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
              aria-label={`Ações de ${name}`}
              disabled={pending}
            />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {item.link ? (
            <DropdownMenuItem onClick={() => run(() => unlinkAction(item.id), "Vínculo desfeito")}>
              <Link2Off />
              Desvincular
            </DropdownMenuItem>
          ) : (
            <>
              <DropdownMenuItem onClick={record}>
                <Receipt />
                Registrar com detalhes
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setLinking(true)}>
                <Link2 />
                Vincular a uma transação
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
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

      <ItemDialog
        period={item.period}
        options={options}
        item={item}
        open={editing}
        onOpenChange={setEditing}
      />
      {!item.link && <LinkDialog item={item} open={linking} onOpenChange={setLinking} />}
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogTitle>Excluir &ldquo;{name}&rdquo; do plano?</AlertDialogTitle>
          <AlertDialogDescription>
            {item.link
              ? "A transação vinculada continua lançada."
              : "Para pular um item neste mês, basta excluí-lo."}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" />}>Cancelar</AlertDialogClose>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => run(() => deletePlannedItemAction(item.id), "Item excluído")}
            >
              Excluir
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
