import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { presetQuery } from "../_transactions/preset";

/**
 * "Guardar" and "Resgatar" for one Reserve: quick-add on phones, the
 * Transactions entry row on desktop, as "Adicionar" does.
 */
export function ReserveShortcuts({ reserveId, name }: { reserveId: string; name: string }) {
  return (
    <div className="flex gap-2">
      <Shortcut reserveId={reserveId} name={name} kind="contribution" />
      <Shortcut reserveId={reserveId} name={name} kind="withdrawal" />
    </div>
  );
}

function Shortcut({
  reserveId,
  name,
  kind,
}: {
  reserveId: string;
  name: string;
  kind: "contribution" | "withdrawal";
}) {
  const query = presetQuery(reserveId, kind);
  const label = kind === "contribution" ? "Guardar" : "Resgatar";
  const Icon = kind === "contribution" ? ArrowDownToLine : ArrowUpFromLine;
  const className = buttonVariants({ variant: "outline", size: "sm" });
  const accessibleName = `${label} ${kind === "contribution" ? "em" : "de"} ${name}`;
  return (
    <>
      <Link href={`/adicionar?${query}`} aria-label={accessibleName} className={cn(className, "md:hidden")}>
        <Icon />
        {label}
      </Link>
      <Link
        href={`/transacoes?novo=1&${query}`}
        aria-label={accessibleName}
        className={cn(className, "hidden md:inline-flex")}
      >
        <Icon />
        {label}
      </Link>
    </>
  );
}
