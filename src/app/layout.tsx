import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Finanças",
  description: "As finanças do casal, sem planilha.",
  // iOS: full screen from the home screen. The icon is `app/apple-icon.png`.
  appleWebApp: { title: "Finanças", statusBarStyle: "default" },
};

/**
 * Colours the phone browser's bar with the app background. It follows the
 * device setting only: a theme forced in the app can leave it mismatched.
 * Hex, because some browsers ignore oklch() here.
 */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" }, // --background
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" }, // .dark --background
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // The theme script sets the `dark` class before React hydrates.
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {children}
          <Toaster position="top-center" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
