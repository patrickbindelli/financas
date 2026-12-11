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

/** Shows a calendar date as `dd/mm`, where the screen already names the Period. */
export function formatDayMonth(date: CalendarDate): string {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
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

/**
 * A Period, held as the first day of the month it is named after: Fevereiro
 * 2027 is `2027-02-01`. The database stores it the same way.
 */
export type Period = CalendarDate;

const pad = (n: number) => String(n).padStart(2, "0");

/** The first day of the month `months` away from the given date's month. */
function monthStart(year: number, month: number, months = 0): Period {
  const d = new Date(Date.UTC(year, month - 1 + months, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`;
}

/**
 * The Period a date falls in. A Period starts on the last day of the previous
 * month, so the day after the date tells which month's Period it is. The
 * database's `public.period_of` does the same.
 */
export function periodOf(date: CalendarDate): Period {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return monthStart(next.getUTCFullYear(), next.getUTCMonth() + 1);
}

/** The Period `by` Periods away. */
export function shiftPeriod(period: Period, by: number): Period {
  const [year, month] = period.split("-").map(Number);
  return monthStart(year, month, by);
}

/** The day before a date. */
export function dayBefore(date: CalendarDate): CalendarDate {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

/** A Period's first day: the last day of the month before the one it's named after. */
function firstDayOf(period: Period): CalendarDate {
  return dayBefore(period);
}

/** A Period's last day: the day before the next Period's first day. */
export function lastDayOf(period: Period): CalendarDate {
  return dayBefore(firstDayOf(shiftPeriod(period, 1)));
}

/**
 * Where a date lands when its Planned item is copied one Period ahead. A
 * Period's first day moves to the next Period's first day. Any other day moves
 * to the same day of the next month, or to that Period's last day when that
 * day doesn't exist or falls past it.
 */
export function nextPeriodDate(date: CalendarDate): CalendarDate {
  const next = shiftPeriod(periodOf(date), 1);
  if (date === firstDayOf(periodOf(date))) return firstDayOf(next);

  const [year, month, day] = date.split("-").map(Number);
  const candidate = new Date(Date.UTC(year, month, day));
  const last = lastDayOf(next);
  // Date.UTC rolls a missing day into the month after, past `last` either way.
  if (candidate.getUTCMonth() !== (month % 12)) return last;
  const moved = candidate.toISOString().slice(0, 10);
  return moved > last ? last : moved;
}

const MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

/** Names a Period, as in "Fevereiro 2027". */
export function formatPeriod(period: Period): string {
  const [year, month] = period.split("-").map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

/** The Period today falls in, in São Paulo. */
export function currentPeriod(now: Date = new Date()): Period {
  return periodOf(today(now));
}
