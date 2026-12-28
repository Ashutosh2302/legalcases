import type { Metadata, Viewport } from "next";
import { Noto_Sans_Devanagari, Public_Sans } from "next/font/google";
import { I18n } from "@/components/client";
import { getLang } from "@/lib/lang";
import "./globals.css";

const latin = Public_Sans({ variable: "--font-latin", subsets: ["latin"], display: "swap" });
const hindi = Noto_Sans_Devanagari({ variable: "--font-hindi", subsets: ["devanagari"], display: "swap" });

const name = "Court Case Monitoring, Dabra Tehsil";
const about = `${process.env.DEMO_MODE === "true" ? "Open the demonstration, no password needed. " : ""}See late court orders, coming hearings and pending replies in one place.`;
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

// The openGraph part, with opengraph-image.jpg beside this file, is what WhatsApp shows when the link is shared.
export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3210"),
  title: { default: name, template: "%s · Court Case Monitoring" },
  description: about,
  openGraph: { type: "website", siteName: "Court Case Monitoring", title: name, description: about, locale: "en_IN", alternateLocale: "hi_IN" },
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
