"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ComponentProps, useState, useTransition } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { messages } from "@/lib/messages";

import { formOptionsAction } from "./actions";
import { type FormOptions, TransactionForm } from "./transaction-form";

const DESKTOP = "(min-width: 768px)";

/**
 * "+ Adicionar": a link to the full-screen quick-add on phones, and a dialog
 * with the same form on desktop. The dialog loads the form's choices when it
 * opens, so the button can sit on any page.
 */
export function AddTransactionButton({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Link>, "href">) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<FormOptions | null | "error">(null);
  const [, startTransition] = useTransition();

  const openDialog = (event: React.MouseEvent) => {
    if (!window.matchMedia(DESKTOP).matches) return;
    // A modified or middle click opens /adicionar in a new tab or window.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    setOptions(null);
    setOpen(true);
    startTransition(async () => {
      try {
        const loaded = await formOptionsAction();
        // Without an Opening balance, quick-add's own page asks for one.
        if (loaded === null) {
          setOpen(false);
          router.push("/adicionar");
        } else setOptions(loaded);
      } catch {
        setOptions("error");
      }
    });
  };

  return (
    <>
      <Link href="/adicionar" className={className} onClick={openDialog} {...props}>
        {children ?? (
          <>
            <Plus />
            Adicionar
          </>
        )}
      </Link>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Adicionar</DialogTitle>
          </DialogHeader>
          {options === "error" ? (
            <p className="text-destructive">{messages.offline}</p>
          ) : options ? (
            <TransactionForm options={options} />
          ) : (
            <p className="text-muted-foreground">Carregando…</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
