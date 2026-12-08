"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { CalendarDate } from "@/lib/dates/dates";
import type { OpeningBalance } from "@/lib/opening-balance/opening-balance";

import { OpeningBalanceForm } from "./opening-balance-form";

export function OpeningBalanceDialog({
  initial,
  today,
}: {
  initial: OpeningBalance;
  today: CalendarDate;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="link" size="sm" className="h-auto p-0" />}>
        Alterar saldo inicial
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Saldo inicial</DialogTitle>
          <DialogDescription>
            Quanto havia na conta no dia em que vocês começaram a usar o app.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <OpeningBalanceForm initial={initial} today={today} onSaved={() => setOpen(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
