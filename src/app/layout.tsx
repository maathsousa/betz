import Script from "next/script";
import type { Metadata, Viewport } from "next";
import { Archivo, Big_Shoulders } from "next/font/google";
import { themeScript } from "@/components/ThemeToggle";
import "./globals.css";

const display = Big_Shoulders({ subsets: ["latin"], weight: "variable", axes: ["opsz"], variable: "--font-display" });
const ui = Archivo({ subsets: ["latin"], weight: "variable", axes: ["wdth"], variable: "--font-ui" });

export const metadata: Metadata = {
  title: "Betz",
  description: "A casa de apostas de brincadeira da Netz.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#130a26" },
    { media: "(prefers-color-scheme: light)", color: "#f1eef7" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="dark" className={`${display.variable} ${ui.variable}`} suppressHydrationWarning>
      <head>
        <Script id="theme" strategy="beforeInteractive">{themeScript}</Script>
      </head>
      <body>{children}</body>
    </html>
  );
}
