import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { objektIds, ladeObjekt, SPRACHEN, t, type Sprache } from "@/lib/objekte";
import Rundgang from "@/components/Rundgang";
import { termineAn } from "@/lib/funktionen";

export async function generateStaticParams() {
  const ids = await objektIds();
  return SPRACHEN.flatMap((lang) => ids.map((objekt) => ({ lang, objekt })));
}

export const dynamicParams = false;

type P = { params: Promise<{ lang: string; objekt: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, objekt } = await params;
  const d = await ladeObjekt(objekt);
  if (!d) return {};
  const s = lang as Sprache;
  return { title: t(d.objekt.titel, s), description: t(d.objekt.kurz, s) };
}

export default async function Seite({ params }: P) {
  const { lang, objekt } = await params;
  const d = await ladeObjekt(objekt);
  if (!d) notFound();
  return <Rundgang objekt={d.objekt} frames={d.frames} sprache={lang as Sprache} termine={termineAn} />;
}
