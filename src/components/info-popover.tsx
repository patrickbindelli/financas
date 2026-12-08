"use client";

import { Info } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** An ⓘ button that shows an explanation on request, instead of permanent help text. */
export function InfoPopover({
  label,
  children,
  open,
  onOpenChange,
}: {
  /** The button's accessible name, such as "Sobre o saldo esperado". */
  label: string;
  children: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            className="text-muted-foreground"
          />
        }
      >
        <Info />
      </PopoverTrigger>
      <PopoverContent align="start" className="text-muted-foreground">
        {children}
      </PopoverContent>
    </Popover>
  );
}
