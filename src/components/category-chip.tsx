import {
  CATEGORY_ICONS,
  COLOR_CLASSES,
  type CategoryColor,
  type CategoryIcon,
} from "@/lib/categories/appearance";
import { cn } from "@/lib/utils";

export type ChipCategory = { name: string; color: CategoryColor; icon: CategoryIcon };

/** A Category as it appears everywhere: its colour, icon and name. */
export function CategoryChip({
  category,
  archived = false,
  className,
}: {
  category: ChipCategory;
  /** Adds "(arquivada)" after the name. */
  archived?: boolean;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[category.icon] ?? CATEGORY_ICONS.tag;
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium",
        (COLOR_CLASSES[category.color] ?? COLOR_CLASSES.slate).chip,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">
        {category.name}
        {archived && " (arquivada)"}
      </span>
    </span>
  );
}

