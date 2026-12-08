import { SignOutButton } from "@/components/sign-out-button";

/** Shell for every signed-in page. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b px-4 py-2">
        <span className="font-semibold">Finanças</span>
        <SignOutButton />
      </header>
      {children}
    </div>
  );
}
