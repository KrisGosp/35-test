import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import Link from "next/link";
import { Chat } from "@/components/chat/chat";
import { LanguageSwitch } from "@/components/language-switch";
import { LangProvider } from "@/lib/i18n";
import { getText } from "@/lib/server-lang";
import "./globals.css";

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin", "cyrillic"],
});

export const metadata: Metadata = {
  title: "Kitchen Widgets",
  description: "Малки помощници за работата в кухнята",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  interactiveWidget: "resizes-content", // keeps the chat box above the phone keyboard
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { lang } = await getText();

  return (
    <html lang={lang} className={`${manrope.variable} antialiased`}>
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <LangProvider lang={lang}>
          <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-line bg-surface px-4">
            <Link href="/" className="flex h-11 items-center text-lg font-bold">
              Kitchen Widgets
            </Link>
            <LanguageSwitch />
          </header>
          <div className="lg:mr-[340px]">
            <main className="mx-auto max-w-3xl px-4 pt-6 pb-28">{children}</main>
          </div>
          <Chat />
        </LangProvider>
      </body>
    </html>
  );
}
