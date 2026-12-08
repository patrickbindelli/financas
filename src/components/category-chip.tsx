import {
  CATEGORY_ICONS,
  COLOR_CLASSES,
  type CategoryColor,
  type CategoryIcon,
} from "@/lib/categories/appearance";
import { cn } from "@/lib/utils";

/** Anything with a name and an appearance: a Category or a Reserve. */
export type ChipItem = { name: string; color: CategoryColor; icon: CategoryIcon };
export type ChipCategory = ChipItem;

/** A Category or a Reserve as it appears everywhere: its colour, icon and name. */
export function AppearanceChip({
  item,
  archived = false,
  className,
}: {
  item: ChipItem;
  /** Adds "(arquivada)" after the name. */
  archived?: boolean;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[item.icon] ?? CATEGORY_ICONS.tag;
  return (
    <span
      className={cn(
        "inline-flex max-w-full min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium",
        (COLOR_CLASSES[item.color] ?? COLOR_CLASSES.slate).chip,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5 shrink-0" />
      <span className="truncate">
        {item.name}
        {archived && " (arquivada)"}
      </span>
    </span>
  );
}

/** A Category's chip. */
export function CategoryChip({
  category,
  ...props
}: { category: ChipItem; archived?: boolean; className?: string }) {
  return <AppearanceChip item={category} {...props} />;
}

/** A Reserve's chip. */
export function ReserveChip({
  reserve,
  ...props
}: { reserve: ChipItem; archived?: boolean; className?: string }) {
  return <AppearanceChip item={reserve} {...props} />;
}

