import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import { formatPeriod, type Period } from "@/lib/dates/dates";

/** URL value for a Period: `aaaa-mm`. */
export const periodParam = (period: Period) => period.slice(0, 7);

/** `?periodo=aaaa-mm` as a Period, or null when it isn't one. */
export function parsePeriod(value: string | string[] | null | undefined): Period | null {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return null;
  return `${value}-01`;
}

/**
 * A Period's name between arrows to the one before and the one after. An
 * arrow with no `href` is shown disabled: there is nothing to browse there.
 */
export function PeriodStepper({
  period,
  headingId,
  previousHref,
  nextHref,
}: {
  period: Period;
  /** Names the section the stepper heads. */
  headingId?: string;
  previousHref: string | null;
  nextHref: string | null;
}) {
  return (
    <div className="flex items-center justify-between gap-2 md:justify-start">
      <PeriodArrow label="Período anterior" href={previousHref}>
        <ChevronLeft />
      </PeriodArrow>
      <h2 id={headingId} className="min-w-36 text-center text-lg font-semibold">
        {formatPeriod(period)}
      </h2>
      <PeriodArrow label="Próximo período" href={nextHref}>
        <ChevronRight />
      </PeriodArrow>
    </div>
  );
}

function PeriodArrow({
  label,
  href,
  children,
}: {
  label: string;
  href: string | null;
  children: React.ReactNode;
}) {
  if (!href) {
    return (
      <Button variant="ghost" size="icon" aria-label={label} disabled>
        {children}
      </Button>
    );
  }
  return (
    <Link href={href} aria-label={label} className={buttonVariants({ variant: "ghost", size: "icon" })}>
      {children}
    </Link>
  );
}
