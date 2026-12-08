import { FieldLegend, FieldSet } from "@/components/ui/field";
import {
  CATEGORY_COLORS,
  CATEGORY_ICON_KEYS,
  CATEGORY_ICONS,
  type CategoryColor,
  type CategoryIcon,
  COLOR_CLASSES,
  COLOR_LABELS,
  ICON_LABELS,
} from "@/lib/categories/appearance";
import { cn } from "@/lib/utils";

/**
 * The colour and icon pickers a Category or a Reserve is styled with, as
 * radios named `color` and `icon`. Uncontrolled: they start on the given keys.
 */
export function AppearanceFields({
  color,
  icon,
}: {
  color: CategoryColor;
  icon: CategoryIcon;
}) {
  return (
    <>
      <FieldSet>
        <FieldLegend variant="label">Cor</FieldLegend>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((key) => (
            <input
              key={key}
              type="radio"
              name="color"
              value={key}
              aria-label={COLOR_LABELS[key]}
              title={COLOR_LABELS[key]}
              defaultChecked={color === key}
              className={cn(
                "size-7 cursor-pointer appearance-none rounded-full outline-none ring-offset-2 ring-offset-background checked:ring-2 checked:ring-foreground focus-visible:ring-2 focus-visible:ring-ring",
                COLOR_CLASSES[key].swatch,
              )}
            />
          ))}
        </div>
      </FieldSet>
      <FieldSet>
        <FieldLegend variant="label">Ícone</FieldLegend>
        <div className="grid grid-cols-7 gap-1 sm:grid-cols-9">
          {CATEGORY_ICON_KEYS.map((key) => {
            const Icon = CATEGORY_ICONS[key];
            return (
              <label
                key={key}
                title={ICON_LABELS[key]}
                className="relative flex size-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted has-checked:bg-muted has-checked:text-foreground has-checked:ring-1 has-checked:ring-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <input
                  type="radio"
                  name="icon"
                  value={key}
                  aria-label={ICON_LABELS[key]}
                  defaultChecked={icon === key}
                  className="absolute inset-0 cursor-pointer appearance-none rounded-md outline-none"
                />
                <Icon aria-hidden className="size-4" />
              </label>
            );
          })}
        </div>
      </FieldSet>
    </>
  );
}
