import type { Metadata, Viewport } from "next";
import { Noto_Sans_Devanagari, Public_Sans } from "next/font/google";
import { I18n } from "@/components/client";
import { getLang } from "@/lib/lang";
import "./globals.css";

const latin = Public_Sans({ variable: "--font-latin", subsets: ["latin"], display: "swap" });
const hindi = Noto_Sans_Devanagari({ variable: "--font-hindi", subsets: ["devanagari"], display: "swap" });

export const metadata: Metadata = { title: { default: "Court Case Monitoring, Dabra Tehsil", template: "%s · Court Case Monitoring" }, robots: { index: false, follow: false } };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${latin.variable} ${hindi.variable} antialiased`}>
      <body><I18n lang={lang}>{children}</I18n></body>
    </html>
  );
}
