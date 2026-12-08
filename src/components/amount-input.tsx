"use client";

import { type ComponentProps, type Ref, useEffect, useLayoutEffect, useRef } from "react";

import { Input } from "@/components/ui/input";
import { messages } from "@/lib/messages";
import {
  type Centavos,
  deleteDigit,
  formatTyped,
  parseBRL,
  typeDigit,
} from "@/lib/money/money";
import { cn } from "@/lib/utils";

/** An amount field's value: centavos, or null while nothing has been typed. */
export type AmountValue = Centavos | null;

/** What a form sends for an amount: unsigned text, as the Server Actions read it. */
export const amountText = (value: AmountValue) => (value === null ? "" : formatTyped(value));

const MAX_DIGITS = 13;

const TEXT_INSERTS = new Set([
  "insertText",
  "insertReplacementText",
  "insertCompositionText",
  "insertFromDrop",
]);

/**
 * Bank-style amount entry: digits fill from the right, deleting removes the
 * last one, and a pasted amount is read the Brazilian way. `negative` shows
 * the amount in red with a "−", as for an "Estorno".
 */
export function AmountInput({
  value,
  onValueChange,
  onPasteError,
  negative = false,
  className,
  ref,
  ...props
}: Omit<
  ComponentProps<"input">,
  "value" | "onChange" | "type" | "inputMode" | "ref"
> & {
  value: AmountValue;
  onValueChange: (value: AmountValue) => void;
  /** Called with the message to show when pasted text isn't an amount. */
  onPasteError?: (message: string) => void;
  negative?: boolean;
  ref?: Ref<HTMLInputElement>;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  // The native listener outlives renders: read the latest value through refs.
  const latest = useRef({ value, onValueChange });
  // Before the browser paints, so a quick next keystroke sees this value.
  useLayoutEffect(() => {
    latest.current = { value, onValueChange };
  });

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const wholeSelected = () =>
      input.value !== "" && input.selectionStart === 0 && input.selectionEnd === input.value.length;

    const onBeforeInput = (event: InputEvent) => {
      const { value, onValueChange } = latest.current;
      // Text only: Enter ("insertLineBreak") must still submit the form.
      if (TEXT_INSERTS.has(event.inputType)) {
        event.preventDefault();
        const digits = (event.data ?? "").replace(/\D/g, "");
        if (!digits) return;
        const start = wholeSelected() ? 0 : (value ?? 0);
        onValueChange(digits.split("").reduce(typeDigit, start));
      } else if (event.inputType.startsWith("delete")) {
        event.preventDefault();
        if (value === null) return;
        // Deleting the last digit, or everything at once, empties the field.
        onValueChange(wholeSelected() || value < 10 ? null : deleteDigit(value));
      }
    };
    input.addEventListener("beforeinput", onBeforeInput);
    return () => input.removeEventListener("beforeinput", onBeforeInput);
  }, []);

  const setRef = (node: HTMLInputElement | null) => {
    inputRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  return (
    <div
      className={cn(
        "relative flex items-center",
        negative && "text-destructive",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute left-2.5 text-[0.75em] text-muted-foreground"
      >
        {negative ? <span className="text-destructive">− R$</span> : "R$"}
      </span>
      <Input
        {...props}
        ref={setRef}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0,00"
        className={cn(
          "h-full pl-[2.6em] text-[length:inherit] tabular-nums md:text-[length:inherit]",
          negative && "pl-[3.4em] text-destructive",
        )}
        value={amountText(value)}
        // Where `beforeinput` isn't honoured (some Android keyboards), read the
        // digits the field now holds instead.
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
          if (digits === "") onValueChange(null);
          else if (digits.length <= MAX_DIGITS) onValueChange(Number(digits));
        }}
        onPaste={(event) => {
          event.preventDefault();
          const parsed = parseBRL(event.clipboardData.getData("text"));
          if (parsed.ok && String(parsed.amount).length > MAX_DIGITS)
            onPasteError?.(messages.amountTooLarge);
          else if (parsed.ok) onValueChange(parsed.amount);
          else
            onPasteError?.(
              parsed.error === "too-precise" ? messages.amountTooPrecise : messages.amountInvalid,
            );
        }}
      />
    </div>
  );
}
