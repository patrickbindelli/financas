"use client";

import { type ReactElement, useActionState, useEffect, useState } from "react";

import { AppearanceFields } from "@/components/appearance-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NEUTRAL_APPEARANCE } from "@/lib/categories/appearance";
import type { Category } from "@/lib/categories/categories";

import {
  type CategoryFormState,
  createCategoryAction,
  updateCategoryAction,
} from "./actions";

const KIND_LABELS = { fixed: "Fixa", variable: "Variável" } as const;

/** Create a Category, or edit one when `category` is given. */
export function CategoryDialog({
  category,
  trigger,
}: {
  category?: Category;
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? "Editar categoria" : "Nova categoria"}</DialogTitle>
        </DialogHeader>
        {/* Remounted on each open so the form starts clean. */}
        {open && <CategoryForm category={category} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({
  category,
  onDone,
}: {
  category?: Category;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<CategoryFormState, FormData>(
    category ? updateCategoryAction : createCategoryAction,
    {},
  );

  useEffect(() => {
    if (state.ok) onDone();
  }, [state, onDone]);

  const kindLocked = category?.isCardBill ?? false;

  return (
    <form action={action}>
      {category && <input type="hidden" name="id" value={category.id} />}
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="category-name">Nome</FieldLabel>
          <Input
            id="category-name"
            name="name"
            defaultValue={category?.name}
            autoComplete="off"
            maxLength={60}
            required
          />
        </Field>
        <FieldSet>
          <FieldLegend variant="label">Tipo</FieldLegend>
          <div className="flex gap-4">
            {(["fixed", "variable"] as const).map((kind) => (
              <label key={kind} className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="kind"
                  value={kind}
                  defaultChecked={(category?.kind ?? "variable") === kind}
                  disabled={kindLocked && kind !== "variable"}
                  className="size-4 accent-primary"
                />
                {KIND_LABELS[kind]}
              </label>
            ))}
          </div>
          {kindLocked && (
            <p className="text-sm text-muted-foreground">
              A categoria do cartão de crédito é sempre variável.
            </p>
          )}
        </FieldSet>
        <AppearanceFields
          color={category?.color ?? NEUTRAL_APPEARANCE.color}
          icon={category?.icon ?? NEUTRAL_APPEARANCE.icon}
        />
        {state.error && <FieldError>{state.error}</FieldError>}
      </FieldGroup>
      <DialogFooter className="mt-6">
        <Button type="submit" disabled={pending}>
          Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}
