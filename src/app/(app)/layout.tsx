import { Plus } from "lucide-react";
import Link from "next/link";

import { MainNav } from "@/components/main-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeMenu } from "@/components/theme-menu";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";


/** Shell for every signed-in page. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-1 flex-col md:flex-row">
      <MainNav action={<AddAction />} footer={<AccountActions />} />
      {/* Bottom padding keeps content clear of the phone's bottom bar. */}
      <div className="flex flex-1 flex-col pb-20 md:pb-0">
        <header className="flex items-center justify-between border-b px-4 py-2 md:hidden">
          <span className="font-semibold">Finanças</span>
          <AccountActions />
        </header>
        {children}
      </div>
    </div>
  );
}

/**
 * "Adicionar" on every signed-in page: on phones, a bottom-bar item opening
 * quick-add; on desktop, a sidebar button opening the Transactions page with
 * the entry row focused.
 */
function AddAction() {
  return (
    <>
      <Link
        href="/adicionar"
        // An icon in a filled circle, so it never looks like the current page.
        className="flex flex-1 flex-col items-center gap-1 py-2 text-xs text-muted-foreground md:hidden"
      >
        <span className="-my-1 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Plus className="size-5" />
        </span>
        Adicionar
      </Link>
      <Link
        href="/transacoes?novo=1"
        className={cn(buttonVariants(), "hidden w-full md:inline-flex")}
      >
        <Plus />
        Adicionar
      </Link>
    </>
  );
}

/** Theme and sign-out, side by side: sidebar footer on desktop, header on phones. */
function AccountActions() {
  return (
    <div className="flex items-center gap-1">
      <ThemeMenu />
      <SignOutButton />
    </div>
  );
}
