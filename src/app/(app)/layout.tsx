import { Plus } from "lucide-react";

import { MainNav } from "@/components/main-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeMenu } from "@/components/theme-menu";
import { cn } from "@/lib/utils";

import { AddTransactionButton } from "./_transactions/add-transaction-button";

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
 * "+ Adicionar" on every signed-in page: a nav item in the phone's bottom bar,
 * a full-width button in the desktop sidebar.
 */
function AddAction() {
  return (
    <AddTransactionButton
      className={cn(
        // Phone: a bottom-bar item whose icon sits in a filled circle, so it
        // never looks like the current page.
        "flex flex-1 flex-col items-center gap-1 py-2 text-xs text-muted-foreground",
        // Desktop: a primary button.
        "md:h-8 md:flex-row md:justify-center md:gap-2 md:rounded-lg md:bg-primary md:py-0 md:text-sm md:font-medium md:text-primary-foreground md:hover:bg-primary/80",
      )}
    >
      <span className="-my-1 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground md:contents">
        <Plus className="size-5 md:size-4" />
      </span>
      Adicionar
    </AddTransactionButton>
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
