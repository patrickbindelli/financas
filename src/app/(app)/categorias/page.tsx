import { Plus } from "lucide-react";
import { Suspense, useId } from "react";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import { type Category, listCategories } from "@/lib/categories/categories";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { CategoryDialog } from "./category-dialog";
import { CategoryRowActions } from "./category-row-actions";

export default function CategoriesPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 md:p-6">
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
  const db = await createSupabaseServerClient();
  const { active, archived } = await listCategories(db);

  return (
    <>
      <CategorySection
        title="Fixas"
        description="Contas recorrentes de valor previsível."
        categories={active.filter((c) => c.kind === "fixed")}
      />
      <CategorySection
        title="Variáveis"
        description="Gastos do dia a dia."
        categories={active.filter((c) => c.kind === "variable")}
      />
      {archived.length > 0 && (
        <CategorySection
          title="Arquivadas"
          description="Não aparecem para novos gastos, mas o histórico continua."
          categories={archived}
        />
      )}
    </>
  );
}

function CategorySection({
  title,
  description,
  categories,
}: {
  title: string;
  description: string;
  categories: Category[];
}) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <div>
        <h2 id={headingId} className="text-lg font-medium">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Table>
        <TableBody>
          {categories.map((category) => (
            <TableRow key={category.id}>
              <TableCell className="font-medium">{category.name}</TableCell>
              <TableCell className="w-0">
                <CategoryRowActions category={category} />
              </TableCell>
            </TableRow>
          ))}
          {categories.length === 0 && (
            <TableRow>
              <TableCell className="text-muted-foreground">Nenhuma categoria.</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </section>
  );
}
