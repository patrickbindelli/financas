import { Check } from "lucide-react";

import type { ItemState, PlannedItemKind } from "@/lib/plan/plan";
import { cn } from "@/lib/utils";

export const BADGE = "inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-medium";

const DONE_BADGE: Record<PlannedItemKind, string> = {
  income: "Recebida",
  bill: "Paga",
  contribution: "Guardada",
};

const LATE_BADGE: Record<PlannedItemKind, string> = {
  income: "Não recebida",
  bill: "Atrasada",
  contribution: "",
};

/** A Planned item's state: "Pendente", "Atrasada"/"Não recebida", or done. */
export function StateBadge({ kind, state }: { kind: PlannedItemKind; state: ItemState }) {
  if (state === "fulfilled") {
    return (
      <span className={cn(BADGE, "bg-done/15 text-done")}>
        <Check aria-hidden className="size-3" />
        {DONE_BADGE[kind]}
      </span>
    );
  }
  if (state === "late") {
    return <span className={cn(BADGE, "bg-late/15 text-late")}>{LATE_BADGE[kind]}</span>;
  }
  return <span className={cn(BADGE, "bg-pending/15 text-pending")}>Pendente</span>;
}
