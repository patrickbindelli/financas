import type { AvatarColor, Partner, Spender } from "@/lib/transactions/transactions";
import { cn } from "@/lib/utils";

/** Written out in full so Tailwind finds them. */
const COLORS: Record<AvatarColor, string> = {
  teal: "bg-avatar-teal text-avatar-teal-foreground",
  amber: "bg-avatar-amber text-avatar-amber-foreground",
};

const SIZES = { sm: "size-5 text-[0.625rem]", md: "size-7 text-xs" } as const;

/** A Partner's initial in their own colour. */
export function PartnerAvatar({
  partner,
  size = "md",
  className,
}: {
  partner: Partner;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={partner.name}
      title={partner.name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold uppercase ring-2 ring-background select-none",
        COLORS[partner.avatarColor],
        SIZES[size],
        className,
      )}
    >
      {partner.name.trim().charAt(0)}
    </span>
  );
}

/** Whose a Transaction is: one Partner's avatar, or both overlapping for "Casal". */
export function WhoseAvatar({
  who,
  partners,
  size = "md",
}: {
  who: Spender;
  /** Both Partners, to show the couple. */
  partners: Partner[];
  size?: keyof typeof SIZES;
}) {
  if (who !== "couple") return <PartnerAvatar partner={who} size={size} />;
  return (
    <span role="img" aria-label="Casal" title="Casal" className="inline-flex shrink-0">
      {partners.map((partner, index) => (
        <span key={partner.id} aria-hidden className={cn(index > 0 && "-ml-2")}>
          <PartnerAvatar partner={partner} size={size} />
        </span>
      ))}
    </span>
  );
}
