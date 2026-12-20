import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Tour from "@/components/Tour";
import { ladeWohnung, wohnungsSlugs } from "@/lib/wohnungen";

type Props = { params: Promise<{ wohnung: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await wohnungsSlugs()).map((wohnung) => ({ wohnung }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const w = await ladeWohnung((await params).wohnung);
  if (!w) return {};
  const c = w.config;
  return {
    title: c.titel,
    description: `${c.adresse} · ${c.flaeche} m² · ${c.zimmer} Zimmer · ${c.preis}. Video-Rundgang mit Grundriss.`,
  };
}

export default async function WohnungSeite({ params }: Props) {
  const w = await ladeWohnung((await params).wohnung);
  if (!w) notFound();
  return <Tour slug={w.slug} config={w.config} frames={w.frames} />;
}
