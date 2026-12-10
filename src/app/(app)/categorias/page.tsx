import { Plus } from "lucide-react";
import { Suspense, useId } from "react";

import { CategoryChip } from "@/components/category-chip";
import { Button } from "@/components/ui/button";
import { type Category, listCategories } from "@/lib/categories/categories";
import { withPartner } from "@/db/with-partner";

import { CategoryDialog } from "./category-dialog";
import { CategoryRowActions } from "./category-row-actions";

const KIND_LABELS = { fixed: "Fixa", variable: "Variável" } as const;

export default function CategoriesPage() {
  return (
    <main className="flex w-full flex-1 flex-col gap-6 p-4 md:p-6 lg:p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Categorias</h1>
        <CategoryDialog
          trigger={
            <Button>
              <Plus />
              Nova categoria
            </Button>
          }
        />
      </div>
      <Suspense fallback={<p className="text-muted-foreground">Carregando…</p>}>
        <CategoryLists />
      </Suspense>
    </main>
  );
}

async function CategoryLists() {
  return withPartner(async (db) => {
    const { active, archived } = await listCategories(db);

    return (
      <>
        <CategorySection title="Ativas" categories={active} />
        {archived.length > 0 && (
          <CategorySection
            title="Arquivadas"
            description="Não aparecem para novos gastos, mas o histórico continua."
            categories={archived}
          />
        )}
      </>
    );
  });
}

function CategorySection({
  title,
  description,
  categories,
}: {
  title: string;
  description?: string;
  categories: Category[];
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div>
        <h2 id={headingId} className="text-sm font-medium text-muted-foreground">
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {categories.length === 0 ? (
        <p className="text-muted-foreground">Nenhuma categoria.</p>
      ) : (
        <ul className="grid gap-x-6 rounded-xl ring-1 ring-foreground/10 lg:grid-cols-2">
          {categories.map((category) => (
            <li
              key={category.id}
              aria-label={category.name}
              className="flex min-h-11 items-center gap-3 border-b px-3 py-1.5 last:border-b-0 lg:[&:nth-last-child(-n+2)]:border-b-0"
            >
              <CategoryChip category={category} className="text-sm" />
              <span className="ml-auto shrink-0 rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                {KIND_LABELS[category.kind]}
              </span>
              <CategoryRowActions category={category} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
