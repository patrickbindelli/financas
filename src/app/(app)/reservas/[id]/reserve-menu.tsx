"use client";

import { Archive, ArchiveRestore, Ellipsis, Pencil } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { messages } from "@/lib/messages";
import type { Reserve } from "@/lib/reserves/reserves";

import { archiveReserveAction, restoreReserveAction } from "../actions";
import { ReserveDialog } from "../reserve-dialog";

/**
 * The rarer actions on a Reserve, behind "⋯": editing its name, look and
 * Starting balance, and archiving or restoring it. Archiving needs a balance
 * of zero, and says so while it isn't.
 */
export function ReserveMenu({ reserve }: { reserve: Reserve }) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const archived = reserve.archivedAt !== null;

  const run = (action: (id: string) => Promise<{ ok: boolean; error?: string }>, done: string) =>
    startTransition(async () => {
      try {
        const result = await action(reserve.id);
        if (result.ok) toast(done);
        else toast.error(result.error);
      } catch {
        toast.error(messages.offline);
      }
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon" aria-label="Mais ações" disabled={pending} />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {!archived && (
            <DropdownMenuItem onClick={() => setEditing(true)}>
              <Pencil />
              Editar nome, aparência e saldo de partida
            </DropdownMenuItem>
          )}
          {archived ? (
            <DropdownMenuItem onClick={() => run(restoreReserveAction, "Reserva restaurada")}>
              <ArchiveRestore />
              Restaurar
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              disabled={reserve.balance !== 0}
              onClick={() => run(archiveReserveAction, "Reserva arquivada")}
            >
              <Archive />
              <span className="flex flex-col">
                Arquivar
                {reserve.balance !== 0 && (
                  <span className="text-xs text-muted-foreground">
                    A reserva precisa estar com saldo zero. Resgate o que sobrou antes.
                  </span>
                )}
              </span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <ReserveDialog reserve={reserve} open={editing} onOpenChange={setEditing} />
    </>
  );
}
