import { ThemeMenu } from "@/components/theme-menu";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Centered card for the signed-out pages (sign-in, password recovery). */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Finanças</CardTitle>
          <CardAction>
            <ThemeMenu />
          </CardAction>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}
