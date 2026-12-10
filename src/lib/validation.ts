import { z } from "zod";

import { type CalendarDate, today } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import { parseBRL } from "@/lib/money/money";

/** A failure a Partner can fix, with the form field it belongs to when there is one. */
export type Failure<Field extends string = string> = {
  ok: false;
  error: string;
  field?: Field;
};

/** The first zod issue, as a Failure pointing at its field. */
export function firstIssue<Field extends string>(error: z.ZodError): Failure<Field> {
  const issue = error.issues[0];
  const field = issue.path[0];
  return {
    ok: false,
    error: issue.message,
    ...(typeof field === "string" && { field: field as Field }),
  };
}

/** An amount typed the Brazilian way, read into unsigned centavos. */
export function typedAmount({ allowZero }: { allowZero: boolean }) {
  return z
    .string(messages.required)
    .trim()
    .min(1, messages.required)
    .transform((text, ctx) => {
      const parsed = parseBRL(text);
      if (!parsed.ok) {
        ctx.addIssue({
          code: "custom",
          message:
            parsed.error === "too-precise" ? messages.amountTooPrecise : messages.amountInvalid,
        });
        return z.NEVER;
      }
      if (!allowZero && parsed.amount === 0) {
        ctx.addIssue({ code: "custom", message: messages.amountZero });
        return z.NEVER;
      }
      return parsed.amount;
    });
}

function isCalendarDate(text: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

/** An `aaaa-mm-dd` date, as a date input sends it. */
export const calendarDate = z
  .string(messages.required)
  .trim()
  .min(1, messages.required)
  .refine(isCalendarDate, { message: messages.calendarDateInvalid, abort: true });

/** An `aaaa-mm-dd` date, as a date input sends it, that is today or earlier in São Paulo. */
export const pastDate = calendarDate.refine(
  (date: CalendarDate) => date <= today(),
  messages.futureDate,
);
