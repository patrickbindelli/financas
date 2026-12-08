"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { type Ref, useState } from "react";

import { Input } from "@/components/ui/input";
import { suggestDescriptions } from "@/lib/transactions/display";

type Suggestion = ReturnType<typeof suggestDescriptions>[number];

/**
 * A description field that suggests past descriptions as they're typed.
 * Choosing one calls `onPick` with it and the Category to fill in, if any.
 */
export function DescriptionInput({
  id,
  value,
  onValueChange,
  suggestions,
  onPick,
  className,
  ref,
  ...props
}: {
  id?: string;
  value: string;
  onValueChange: (description: string) => void;
  /** Already matched to `value` by `suggestDescriptions`; empty for none. */
  suggestions: Suggestion[];
  onPick: (suggestion: Suggestion) => void;
  className?: string;
  ref?: Ref<HTMLInputElement>;
  "aria-invalid"?: boolean;
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Autocomplete.Root
      items={suggestions}
      filter={null}
      // Closed while there's nothing to suggest, so it never covers the form.
      open={open && suggestions.length > 0}
      onOpenChange={setOpen}
      value={value}
      itemToStringValue={(s: Suggestion) => s.description}
      onValueChange={(text, details) => {
        onValueChange(text);
        if (details.reason === "item-press") {
          const picked = suggestions.find((s) => s.description === text);
          if (picked) onPick(picked);
        }
      }}
    >
      <Autocomplete.Input
        render={<Input ref={ref} />}
        id={id}
        autoComplete="off"
        maxLength={200}
        className={className}
        {...props}
      />
      <Autocomplete.Portal>
        <Autocomplete.Positioner className="isolate z-50" sideOffset={6} align="start">
          <Autocomplete.Popup
            className="max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) overflow-hidden rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            <Autocomplete.List className="max-h-72 overflow-y-auto overscroll-contain p-1">
              {(suggestion: Suggestion) => (
                <Autocomplete.Item
                  key={suggestion.description}
                  value={suggestion}
                  className="flex cursor-default items-center rounded-md px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  {suggestion.description}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
