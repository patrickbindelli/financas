/**
 * Calendar dates (no time, no time zone) as ISO strings `aaaa-mm-dd`, the
 * same shape Postgres `date` columns use.
 */
export type CalendarDate = string;

/** Shows a calendar date as `dd/mm/aaaa`. */
export function formatDate(date: CalendarDate): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

const saoPaulo = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's date in São Paulo, whatever the device's time zone. */
export function today(now: Date = new Date()): CalendarDate {
  // The en-CA locale formats dates as aaaa-mm-dd.
  return saoPaulo.format(now);
}

export type ParseDateResult = { ok: true; date: CalendarDate } | { ok: false };

/** Reads `dd/mm/aaaa`, rejecting dates that don't exist. */
export function parseDate(input: string): ParseDateResult {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input.trim());
  if (!match) return { ok: false };
  const [, day, month, year] = match;
  const check = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    check.getUTCFullYear() !== Number(year) ||
    check.getUTCMonth() !== Number(month) - 1 ||
    check.getUTCDate() !== Number(day)
  ) {
    return { ok: false };
  }
  return { ok: true, date: `${year}-${month}-${day}` };
}
