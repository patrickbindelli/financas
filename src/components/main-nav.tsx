"use client";

import { ArrowLeftRight, House, PiggyBank, Tags } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, Suspense } from "react";

import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Início", icon: House },
  { href: "/transacoes", label: "Transações", icon: ArrowLeftRight },
  { href: "/reservas", label: "Reservas", icon: PiggyBank },
  { href: "/categorias", label: "Categorias", icon: Tags },
] as const;

/**
 * The one main navigation: a bottom bar on phones, a sidebar on desktop.
 * `action` sits under the title on desktop and in the middle of the bottom
 * bar on phones. `footer` is shown at the bottom of the sidebar only.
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
        // The current path is request data: the shell shows the link unmarked
        // until it is known.
        <Suspense key={link.href} fallback={<NavLink {...link} active={false} />}>
          <div className={cn("flex flex-1 md:block md:flex-none", index < 2 ? "order-1" : "order-3", "md:order-none")}>
            <CurrentNavLink {...link} />
          </div>
        </Suspense>
      ))}
      {footer && <div className="hidden md:mt-auto md:block">{footer}</div>}
    </nav>
  );
}

type NavItem = (typeof links)[number];

function CurrentNavLink(link: NavItem) {
  const pathname = usePathname();
  const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
  return <NavLink {...link} active={active} />;
}

function NavLink({ href, label, icon: Icon, active }: NavItem & { active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-1 flex-col items-center gap-1 py-2 text-xs text-muted-foreground md:flex-none md:flex-row md:gap-2 md:rounded-md md:px-2 md:text-sm",
        // The accent marks where you are.
        active && "font-medium text-primary md:bg-primary/10",
      )}
    >
      <Icon className="size-5 md:size-4" />
      {label}
    </Link>
  );
}
