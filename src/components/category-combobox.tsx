"use client";

import { AppearanceChip, type ChipItem } from "@/components/category-chip";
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

export type PickerItem = ChipItem & { id: string; archived?: boolean };
export type ComboboxCategory = PickerItem;

type PickerProps = {
  id?: string;
  /** The chosen item's id, or empty. */
  value: string;
  onValueChange: (id: string) => void;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
};

/** Picks a Category by typing or from the list, each shown as its chip, in the order given. */
export function CategoryCombobox({
  categories,
  ...props
}: PickerProps & { categories: PickerItem[] }) {
  return (
    <AppearanceCombobox items={categories} empty="Nenhuma categoria encontrada." {...props} />
  );
}

/** Picks a Reserve by typing or from the list, each shown as its chip, sorted by name. */
export function ReserveCombobox({
  reserves,
  ...props
}: PickerProps & { reserves: PickerItem[] }) {
  const byName = [...reserves].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return <AppearanceCombobox items={byName} empty="Nenhuma reserva encontrada." {...props} />;
}

function AppearanceCombobox({
  id,
  items,
  empty,
  value,
  onValueChange,
  className,
  ...props
}: PickerProps & { items: PickerItem[]; empty: string }) {
  const selected = items.find((c) => c.id === value) ?? null;
  const Icon = selected ? CATEGORY_ICONS[selected.icon] : null;
  return (
    <Combobox
      items={items}
      value={selected}
      onValueChange={(item) => onValueChange(item?.id ?? "")}
      itemToStringLabel={(c: PickerItem) => c.name}
      itemToStringValue={(c: PickerItem) => c.id}
      isItemEqualToValue={(a: PickerItem, b: PickerItem) => a.id === b.id}
      filter={(c: PickerItem, query) => fold(c.name).includes(fold(query.trim()))}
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
        <ComboboxEmpty>{empty}</ComboboxEmpty>
        <ComboboxList>
          {(item: PickerItem) => (
            <ComboboxItem key={item.id} value={item}>
              <AppearanceChip item={item} archived={item.archived} />
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
