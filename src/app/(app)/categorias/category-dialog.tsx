"use client";

import { type ReactElement, useActionState, useEffect, useState } from "react";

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
import {
  CATEGORY_COLORS,
  CATEGORY_ICON_KEYS,
  CATEGORY_ICONS,
  COLOR_CLASSES,
  COLOR_LABELS,
  ICON_LABELS,
  NEUTRAL_APPEARANCE,
} from "@/lib/categories/appearance";
import type { Category } from "@/lib/categories/categories";
import { cn } from "@/lib/utils";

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
        <FieldSet>
          <FieldLegend variant="label">Cor</FieldLegend>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_COLORS.map((color) => (
              <input
                key={color}
                type="radio"
                name="color"
                value={color}
                aria-label={COLOR_LABELS[color]}
                title={COLOR_LABELS[color]}
                defaultChecked={(category?.color ?? NEUTRAL_APPEARANCE.color) === color}
                className={cn(
                  "size-7 cursor-pointer appearance-none rounded-full outline-none ring-offset-2 ring-offset-background checked:ring-2 checked:ring-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  COLOR_CLASSES[color].swatch,
                )}
              />
            ))}
          </div>
        </FieldSet>
        <FieldSet>
          <FieldLegend variant="label">Ícone</FieldLegend>
          <div className="grid grid-cols-7 gap-1 sm:grid-cols-9">
            {CATEGORY_ICON_KEYS.map((icon) => {
              const Icon = CATEGORY_ICONS[icon];
              return (
                <label
                  key={icon}
                  title={ICON_LABELS[icon]}
                  className="relative flex size-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted has-checked:bg-muted has-checked:text-foreground has-checked:ring-1 has-checked:ring-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
                >
                  <input
                    type="radio"
                    name="icon"
                    value={icon}
                    aria-label={ICON_LABELS[icon]}
                    defaultChecked={(category?.icon ?? NEUTRAL_APPEARANCE.icon) === icon}
                    className="absolute inset-0 cursor-pointer appearance-none rounded-md outline-none"
                  />
                  <Icon aria-hidden className="size-4" />
                </label>
              );
            })}
          </div>
        </FieldSet>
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
