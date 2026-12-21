import type { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Kopf from "@/components/portal/Kopf";
import Projekt from "@/components/portal/Projekt";
import { angemeldetesKonto, eigeneEinreichung } from "@/lib/portal/wache";
import { dateienMitStand } from "@/lib/portal/daten";

export const metadata: Metadata = { title: "Projekt", robots: { index: false } };
export const dynamic = "force-dynamic";
export const dynamicParams = true;

export default async function Seite({ params }: { params: Promise<{ lang: string; einreichung: string }> }) {
  const { lang, einreichung } = await params;
  if (lang !== "de") redirect(`/de/konto/${einreichung}`);
  const konto = await angemeldetesKonto().catch(() => null);
  if (!konto) redirect("/de/anmelden");
  const e = await eigeneEinreichung(konto, einreichung);
  if (!e) notFound();
  const dateien = (await dateienMitStand(e)).map(({ crc: _c, ...d }) => d);
  return (
    <main className="portal">
      <Kopf rolle="makler" links={[{ href: "/de/konto", text: "Übersicht" }]} />
      <div className="p-inhalt">
        <Projekt einreichung={{ ...e, dateien }} />
      </div>
    </main>
  );
}
