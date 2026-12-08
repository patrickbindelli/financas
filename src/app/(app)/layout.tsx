import { MainNav } from "@/components/main-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeMenu } from "@/components/theme-menu";

/** Shell for every signed-in page. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-1 flex-col md:flex-row">
      <MainNav footer={<AccountActions />} />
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

/** Theme and sign-out, side by side: sidebar footer on desktop, header on phones. */
function AccountActions() {
  return (
    <div className="flex items-center gap-1">
      <ThemeMenu />
      <SignOutButton />
    </div>
  );
}
