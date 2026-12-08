"use client";

import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { Category } from "@/lib/categories/categories";

import { archiveCategoryAction, restoreCategoryAction } from "./actions";
import { CategoryDialog } from "./category-dialog";

export function CategoryRowActions({ category }: { category: Category }) {
  const [pending, startTransition] = useTransition();
  const archived = category.archivedAt !== null;

  const run = (action: (id: string) => Promise<{ error?: string }>) =>
    startTransition(async () => {
      const result = await action(category.id);
      if (result.error) toast.error(result.error);
    });

  return (
    <div className="flex justify-end gap-1">
      {!archived && (
        <CategoryDialog
          category={category}
          trigger={
            <Button variant="ghost" size="sm" aria-label="Editar">
              <Pencil />
              <span className="hidden sm:inline">Editar</span>
            </Button>
          }
        />
      )}
      {archived ? (
        <Button
          variant="ghost"
          size="sm"
          aria-label="Restaurar"
          disabled={pending}
          onClick={() => run(restoreCategoryAction)}
        >
          <ArchiveRestore />
          <span className="hidden sm:inline">Restaurar</span>
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          aria-label="Arquivar"
          disabled={pending || category.isCardBill}
          title={
            category.isCardBill
              ? "A categoria do cartão de crédito não pode ser arquivada."
              : undefined
          }
          onClick={() => run(archiveCategoryAction)}
        >
          <Archive />
          <span className="hidden sm:inline">Arquivar</span>
        </Button>
      )}
    </div>
  );
}
