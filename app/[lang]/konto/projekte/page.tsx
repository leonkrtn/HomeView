import type { Metadata } from "next";
import KontoSeite, { ladeKonto } from "@/components/portal/KontoSeite";
import { NeuesProjekt } from "@/components/portal/KontoTeile";
import { ProjektTabelle } from "@/components/portal/KontoTabellen";
import { projektZeile } from "@/lib/portal/ansicht";

export const metadata: Metadata = { title: "Projekte", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const k = await ladeKonto(lang, "/de/konto/projekte");
  const projekte = await Promise.all(k.projekte.map((e) => projektZeile(e, k.konto.name)));
  return (
    <KontoSeite
      k={k}
      pfad="/de/konto/projekte"
      titel="Projekte"
      unter="Ein Projekt je Objekt. Solange es nicht in Arbeit ist, können Sie alles ändern."
      aktionen={<NeuesProjekt klein />}
    >
      {projekte.length === 0
        ? <p className="p-leer">Noch keine Projekte. Mit „Neues Projekt anlegen“ beginnen Sie das erste.</p>
        : <ProjektTabelle projekte={projekte} />}
    </KontoSeite>
  );
}
