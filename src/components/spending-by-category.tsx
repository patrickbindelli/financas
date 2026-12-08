"use client";

import { useState } from "react";

import { CategoryChip } from "@/components/category-chip";
import { Button } from "@/components/ui/button";
import { COLOR_CLASSES } from "@/lib/categories/appearance";
import { formatBRL } from "@/lib/money/money";
import { type CategorySpending, rankSpending, type RankedSpending } from "@/lib/transactions/display";
import type { SpendingCategory } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

const SHOWN = 5;

/**
 * A Period's spending by Category, largest first. `folded` lists the five
 * largest and combines the rest into "Outras"; `expandable` lists the five
 * largest and reveals the rest on request.
 */
export function SpendingByCategory({
  rows,
  variant,
  className,
}: {
  rows: CategorySpending<SpendingCategory>[];
  variant: "folded" | "expandable";
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  if (rows.length === 0) {
    return <p className={cn("text-sm text-muted-foreground", className)}>Nenhuma despesa ainda.</p>;
  }

  const folded = rankSpending(rows, SHOWN);
  const { ranked, others } =
    variant === "folded"
      ? folded
      : expanded
        ? rankSpending(rows)
        : { ranked: folded.ranked, others: null };
  const hidden = variant === "expandable" && !expanded ? (folded.others?.count ?? 0) : 0;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <ul aria-label="Gastos por categoria" className="flex flex-col gap-2">
        {ranked.map((line) => (
          <SpendingLine key={line.category.id} line={line} />
        ))}
        {others && (
          <li aria-label="Outras" className="flex items-center justify-between gap-3 text-sm">
            <span className="px-1.5 text-muted-foreground">Outras</span>
            <span className="tabular-nums">{formatBRL(others.amount)}</span>
          </li>
        )}
      </ul>
      {hidden > 0 && (
        <Button
          variant="link"
          size="sm"
          className="self-start px-0"
          onClick={() => setExpanded(true)}
        >
          Ver todas ({hidden} a mais)
        </Button>
      )}
    </div>
  );
}

function SpendingLine({ line }: { line: RankedSpending<SpendingCategory> }) {
  return (
    <li aria-label={line.category.name} className="flex flex-col gap-1 text-sm">
      <span className="flex items-center justify-between gap-3">
        <CategoryChip category={line.category} archived={line.category.archived} />
        <span className="tabular-nums">{formatBRL(line.amount)}</span>
      </span>
      {line.bar !== null && (
        <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
          <span
            className={cn("block h-full rounded-full", COLOR_CLASSES[line.category.color].swatch)}
            style={{ width: `${Math.max(line.bar * 100, 2)}%` }}
          />
        </span>
      )}
    </li>
  );
}
