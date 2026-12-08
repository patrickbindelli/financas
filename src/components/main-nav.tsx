"use client";

import { House, Tags } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, Suspense } from "react";

import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Início", icon: House },
  { href: "/categorias", label: "Categorias", icon: Tags },
] as const;

/**
 * The one main navigation: a bottom bar on phones, a sidebar on desktop.
 * `footer` is shown at the bottom of the sidebar only.
 */
export function MainNav({ footer }: { footer?: ReactNode }) {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 flex border-t bg-background pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-svh md:w-56 md:shrink-0 md:flex-col md:gap-1 md:border-t-0 md:border-r md:p-3"
    >
      <span className="hidden px-2 pb-4 pt-2 text-lg font-semibold md:block">
        Finanças
      </span>
      {links.map((link) => (
        // The current path is request data: the shell shows the link unmarked
        // until it is known.
        <Suspense key={link.href} fallback={<NavLink {...link} active={false} />}>
          <CurrentNavLink {...link} />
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
        active && "text-foreground md:bg-muted",
      )}
    >
      <Icon className="size-5 md:size-4" />
      {label}
    </Link>
  );
}
