import type { Metadata, Viewport } from "next";
import { Noto_Sans_Devanagari, Public_Sans } from "next/font/google";
import { I18n } from "@/components/client";
import { getLang } from "@/lib/lang";
import { shareText, shareTitle, site, siteName } from "@/lib/share";
import "./globals.css";

const latin = Public_Sans({ variable: "--font-latin", subsets: ["latin"], display: "swap" });
const hindi = Noto_Sans_Devanagari({ variable: "--font-hindi", subsets: ["devanagari"], display: "swap" });

// The openGraph part, with opengraph-image.jpg beside this file, is what WhatsApp shows when the link is shared.
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: shareTitle, template: "%s · Court Case Monitoring" },
  description: shareText,
  openGraph: { type: "website", siteName, title: shareTitle, description: shareText, locale: "en_IN", alternateLocale: "hi_IN" },
  twitter: { card: "summary_large_image" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${latin.variable} ${hindi.variable} antialiased`}>
      <body><I18n lang={lang}>{children}</I18n></body>
    </html>
  );
}
