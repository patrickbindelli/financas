"use client";

import {
  ArrowLeftRight,
  CalendarCheck,
  Ellipsis,
  House,
  type LucideIcon,
  PiggyBank,
  Tags,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, Suspense, useState } from "react";

import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** On phones, reached through "Mais" rather than the bottom bar. */
  inSheet?: boolean;
};

const links: readonly NavItem[] = [
  { href: "/", label: "Início", icon: House },
  { href: "/transacoes", label: "Transações", icon: ArrowLeftRight },
  { href: "/plano", label: "Plano", icon: CalendarCheck },
  { href: "/reservas", label: "Reservas", icon: PiggyBank, inSheet: true },
  { href: "/categorias", label: "Categorias", icon: Tags, inSheet: true },
];

const sheetLinks = links.filter((link) => link.inSheet);

const isCurrent = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

/**
 * The one main navigation: a bottom bar on phones, a sidebar on desktop.
 * `action` sits under the title on desktop and in the middle of the bottom
 * bar on phones. `footer` is shown at the bottom of the sidebar only.
 *
 * The bottom bar shows Início, Transações, the action, Plano and "Mais", which
 * slides up a sheet with the other pages. The sidebar lists every page.
 */
export function MainNav({ action, footer }: { action?: ReactNode; footer?: ReactNode }) {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-background pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-svh md:w-56 md:shrink-0 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3"
    >
      <span className="hidden px-2 pb-4 pt-2 text-lg font-semibold md:block">
        Finanças
      </span>
      {action && <div className="order-2 flex flex-1 md:order-none md:mb-3 md:block md:flex-none">{action}</div>}
      {links.map((link, index) => (
        // Outside the Suspense boundary, so the shell places and hides the
        // link the same way before the current path is known.
        <div
          key={link.href}
          className={cn(
            "flex-1 md:block md:flex-none",
            link.inSheet ? "hidden" : "flex",
            index < 2 ? "order-1" : "order-3",
            "md:order-none",
          )}
        >
          {/* The current path is request data: the shell shows the link
              unmarked until it is known. */}
          <Suspense fallback={<NavLink {...link} active={false} />}>
            <CurrentNavLink {...link} />
          </Suspense>
        </div>
      ))}
      <div className="order-4 flex flex-1 md:hidden">
        <Suspense fallback={<MoreButton active={false} />}>
          <MoreSheet />
        </Suspense>
      </div>
      {footer && <div className="hidden md:mt-auto md:block">{footer}</div>}
    </nav>
  );
}

function CurrentNavLink(link: NavItem) {
  const pathname = usePathname();
  return <NavLink {...link} active={isCurrent(link.href, pathname)} />;
}

const itemClass = (active: boolean) =>
  cn(
    "flex flex-1 flex-col items-center gap-1 py-2 text-xs text-muted-foreground md:flex-none md:flex-row md:gap-2 md:rounded-md md:px-2 md:text-sm",
    // The accent marks where you are.
    active && "font-medium text-primary md:bg-primary/10",
  );

function NavLink({
  href,
  label,
  icon: Icon,
  active,
}: NavItem & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={itemClass(active)}
    >
      <Icon className="size-5 md:size-4" />
      {label}
    </Link>
  );
}

function MoreButton({ active, ...props }: { active: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      className={itemClass(active)}
      {...props}
    >
      <Ellipsis className="size-5" />
      Mais
    </button>
  );
}

/** "Mais" on phones: a sheet with the pages the bottom bar has no room for. */
function MoreSheet() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = sheetLinks.some((link) => isCurrent(link.href, pathname));
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={<MoreButton active={active} />} />
      <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)]">
        <SheetHeader>
          <SheetTitle>Mais</SheetTitle>
        </SheetHeader>
        <ul className="flex flex-col gap-1 px-4 pb-4">
          {sheetLinks.map(({ href, label, icon: Icon }) => {
            const current = isCurrent(href, pathname);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-3 text-base",
                    current && "bg-primary/10 font-medium text-primary",
                  )}
                >
                  <Icon className="size-5" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
