"use client";

import { Plus } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";

import { NewCategoryDialog } from "@/app/(app)/categorias/category-dialog";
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

/**
 * Picks a Category by typing or from the list, in the order given. The list
 * ends with "Nova categoria", which creates one in place and picks it.
 */
export function CategoryCombobox({
  categories,
  ...props
}: PickerProps & { categories: PickerItem[] }) {
  const [creating, setCreating] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <AppearanceCombobox
        items={categories}
        empty="Nenhuma categoria encontrada."
        inputRef={input}
        footer={(close) => (
          <button
            type="button"
            onClick={() => {
              close();
              setCreating(true);
            }}
            className="flex w-full items-center gap-2 rounded-md px-1.5 py-2 text-sm text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
          >
            <Plus className="size-4" />
            Nova categoria
          </button>
        )}
        {...props}
      />
      <NewCategoryDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={props.onValueChange}
        finalFocus={input}
      />
    </>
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
  inputRef,
  footer,
  ...props
}: PickerProps & {
  items: PickerItem[];
  empty: string;
  inputRef?: React.Ref<HTMLInputElement>;
  /** Shown under the list; `close` closes the list. */
  footer?: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // The list lines up with the whole field (icon and arrow included), not
  // just its text box.
  const field = useRef<HTMLDivElement>(null);
  const selected = items.find((c) => c.id === value) ?? null;
  const Icon = selected ? CATEGORY_ICONS[selected.icon] : null;
  return (
    <Combobox
      open={open}
      onOpenChange={setOpen}
      items={items}
      value={selected}
      onValueChange={(item) => onValueChange(item?.id ?? "")}
      itemToStringLabel={(c: PickerItem) => c.name}
      itemToStringValue={(c: PickerItem) => c.id}
      isItemEqualToValue={(a: PickerItem, b: PickerItem) => a.id === b.id}
      filter={(c: PickerItem, query) => fold(c.name).includes(fold(query.trim()))}
      autoHighlight
    >
      <div ref={field} className="w-full">
        <ComboboxInput
          ref={inputRef}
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
      </div>
      <ComboboxContent anchor={field}>
        <ComboboxEmpty>{empty}</ComboboxEmpty>
        <ComboboxList>
          {(item: PickerItem) => (
            <ComboboxItem key={item.id} value={item} className="py-2">
              {/* Only the chosen one keeps its full chip: a whole list of
                  them is too much colour. */}
              {item.id === value ? (
                <AppearanceChip item={item} archived={item.archived} />
              ) : (
                <QuietOption item={item} />
              )}
            </ComboboxItem>
          )}
        </ComboboxList>
        {footer && <div className="border-t p-1">{footer(() => setOpen(false))}</div>}
      </ComboboxContent>
    </Combobox>
  );
}

/** An option that isn't chosen: its icon in its colour, its name in plain text. */
function QuietOption({ item }: { item: PickerItem }) {
  const Icon = CATEGORY_ICONS[item.icon] ?? CATEGORY_ICONS.tag;
  return (
    <span className="flex min-w-0 items-center gap-2 px-1.5">
      <Icon
        aria-hidden
        className={cn("size-3.5 shrink-0", (COLOR_CLASSES[item.color] ?? COLOR_CLASSES.slate).text)}
      />
      <span className="truncate">
        {item.name}
        {item.archived && " (arquivada)"}
      </span>
    </span>
  );
}
