import type { Metadata } from "next";
import { notFound } from "next/navigation";
import KontoSeite, { ladeKonto } from "@/components/portal/KontoSeite";
import Projekt from "@/components/portal/Projekt";
import { eigeneEinreichung } from "@/lib/portal/wache";
import { dateienMitStand } from "@/lib/portal/daten";

export const metadata: Metadata = { title: "Projekt", robots: { index: false } };
export const dynamic = "force-dynamic";
export const dynamicParams = true;

export default async function Seite({ params }: { params: Promise<{ lang: string; einreichung: string }> }) {
  const { lang, einreichung } = await params;
  const k = await ladeKonto(lang, `/de/konto/${einreichung}`);
  const e = await eigeneEinreichung(k.konto, einreichung);
  if (!e) notFound();
  const dateien = (await dateienMitStand(e)).map(({ crc: _c, ...d }) => d);
  return (
    <KontoSeite k={k} aktiv="/de/konto/projekte">
      <Projekt einreichung={{ ...e, dateien }} />
    </KontoSeite>
  );
}
