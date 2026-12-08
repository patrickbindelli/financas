"use client";

import { useState } from "react";

import { InfoPopover } from "@/components/info-popover";
import { Button } from "@/components/ui/button";
import { type CalendarDate, formatDate } from "@/lib/dates/dates";
import { formatBRL } from "@/lib/money/money";
import type { OpeningBalance } from "@/lib/opening-balance/opening-balance";

import { OpeningBalanceDialog } from "./opening-balance-dialog";

/**
 * The ⓘ next to the Expected balance: what to compare it with, the Opening
 * balance it counts from, and a way to change that.
 */
export function ExpectedBalanceInfo({
  opening,
  today,
}: {
  opening: OpeningBalance;
  today: CalendarDate;
}) {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  return (
    <>
      <InfoPopover label="Sobre o saldo esperado" open={popoverOpen} onOpenChange={setPopoverOpen}>
        <p>Compare com o saldo do banco. Se for diferente, falta lançar alguma transação.</p>
        <p>
          Desde o saldo inicial de {formatBRL(opening.amount)} em {formatDate(opening.date)}.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          onClick={() => {
            setPopoverOpen(false);
            setDialogOpen(true);
          }}
        >
          Alterar saldo inicial
        </Button>
      </InfoPopover>
      <OpeningBalanceDialog
        initial={opening}
        today={today}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
      />
    </>
  );
}
