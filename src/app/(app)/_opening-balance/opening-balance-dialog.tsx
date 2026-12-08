"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CalendarDate } from "@/lib/dates/dates";
import type { OpeningBalance } from "@/lib/opening-balance/opening-balance";

import { OpeningBalanceForm } from "./opening-balance-form";

/** Changes the Opening balance. Opened by its caller. */
export function OpeningBalanceDialog({
  initial,
  today,
  open,
  onOpenChange,
}: {
  initial: OpeningBalance;
  today: CalendarDate;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Saldo inicial</DialogTitle>
          <DialogDescription>
            Quanto havia na conta no dia em que vocês começaram a usar o app.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <OpeningBalanceForm initial={initial} today={today} onSaved={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
