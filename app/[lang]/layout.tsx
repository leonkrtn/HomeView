import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { SPRACHEN, type Sprache } from "@/lib/objekt";
import { schriftKlassen } from "@/lib/schriften";
import "../globals.css";

export const metadata: Metadata = {
  title: { default: "Rundgänge", template: "%s · Rundgang" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f4f4f2",
};

export function generateStaticParams() {
  return SPRACHEN.map((lang) => ({ lang }));
}

export const dynamicParams = false;

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!SPRACHEN.includes(lang as Sprache)) notFound();
  return (
    <html lang={lang} className={schriftKlassen}>
      <body>{children}</body>
    </html>
  );
}
