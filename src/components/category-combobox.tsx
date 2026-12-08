"use client";

import { CategoryChip, type ChipCategory } from "@/components/category-chip";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { InputGroupAddon } from "@/components/ui/input-group";
import { CATEGORY_ICONS, COLOR_CLASSES } from "@/lib/categories/appearance";
import { fold } from "@/lib/transactions/display";
import { cn } from "@/lib/utils";

export type ComboboxCategory = ChipCategory & { id: string; archived?: boolean };

/** Picks a Category by typing or from the list, each shown as its chip, in the order given. */
export function CategoryCombobox({
  id,
  categories,
  value,
  onValueChange,
  className,
  ...props
}: {
  id?: string;
  categories: ComboboxCategory[];
  /** The chosen Category's id, or empty. */
  value: string;
  onValueChange: (categoryId: string) => void;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
}) {
  const selected = categories.find((c) => c.id === value) ?? null;
  const Icon = selected ? CATEGORY_ICONS[selected.icon] : null;
  return (
    <Combobox
      items={categories}
      value={selected}
      onValueChange={(category) => onValueChange(category?.id ?? "")}
      itemToStringLabel={(c: ComboboxCategory) => c.name}
      itemToStringValue={(c: ComboboxCategory) => c.id}
      isItemEqualToValue={(a: ComboboxCategory, b: ComboboxCategory) => a.id === b.id}
      filter={(c: ComboboxCategory, query) => fold(c.name).includes(fold(query.trim()))}
      autoHighlight
    >
      <ComboboxInput
        id={id}
        placeholder="Escolha…"
        className={cn("w-full", className)}
        {...props}
      >
        {selected && Icon && (
          <InputGroupAddon align="inline-start">
            <span
              className={cn(
                "flex size-5 items-center justify-center rounded",
                COLOR_CLASSES[selected.color].chip,
              )}
            >
              <Icon className="size-3.5" />
            </span>
          </InputGroupAddon>
        )}
      </ComboboxInput>
      <ComboboxContent>
        <ComboboxEmpty>Nenhuma categoria encontrada.</ComboboxEmpty>
        <ComboboxList>
          {(category: ComboboxCategory) => (
            <ComboboxItem key={category.id} value={category}>
              <CategoryChip category={category} archived={category.archived} />
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
