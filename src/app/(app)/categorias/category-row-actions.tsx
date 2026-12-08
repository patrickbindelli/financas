"use client";

import { Archive, ArchiveRestore, Ellipsis, Pencil } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Category } from "@/lib/categories/categories";

import { archiveCategoryAction, restoreCategoryAction } from "./actions";
import { CategoryDialog } from "./category-dialog";

/** Edit on the row; archiving and restoring, used rarely, behind "⋯". */
export function CategoryRowActions({ category }: { category: Category }) {
  const [pending, startTransition] = useTransition();
  const archived = category.archivedAt !== null;

  const run = (action: (id: string) => Promise<{ error?: string }>) =>
    startTransition(async () => {
      const result = await action(category.id);
      if (result.error) toast.error(result.error);
    });

  return (
    <div className="flex shrink-0 justify-end gap-1">
      {!archived && (
        <CategoryDialog
          category={category}
          trigger={
            <Button variant="ghost" size="icon-sm" aria-label="Editar" title="Editar">
              <Pencil />
            </Button>
          }
        />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="ghost" size="icon-sm" aria-label="Mais ações" disabled={pending} />
          }
        >
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto">
          {archived ? (
            <DropdownMenuItem onClick={() => run(restoreCategoryAction)}>
              <ArchiveRestore />
              Restaurar
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              disabled={category.isCardBill}
              onClick={() => run(archiveCategoryAction)}
            >
              <Archive />
              <span className="flex flex-col">
                Arquivar
                {category.isCardBill && (
                  <span className="text-xs text-muted-foreground">
                    A categoria do cartão de crédito não pode ser arquivada.
                  </span>
                )}
              </span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
