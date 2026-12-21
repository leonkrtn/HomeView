import type { Metadata } from "next";
import KontoSeite, { ladeKonto } from "@/components/portal/KontoSeite";
import { RundgangTabelle } from "@/components/portal/KontoTabellen";
import { rundgaengeVon } from "@/lib/portal/ansicht";

export const metadata: Metadata = { title: "Rundgänge", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const k = await ladeKonto(lang, "/de/konto/rundgaenge");
  const rundgaenge = await rundgaengeVon(k.konto.objekte, true);
  return (
    <KontoSeite
      k={k}
      pfad="/de/konto/rundgaenge"
      titel="Rundgänge"
      unter="Gezählt wird ohne Cookies und ohne IP-Adressen. Jeder Seitenaufruf zählt einmal."
    >
      {rundgaenge.length === 0
        ? <p className="p-leer">Noch kein Rundgang online. Sobald einer fertig ist, stehen hier der Link und die Zahlen dazu.</p>
        : <RundgangTabelle rundgaenge={rundgaenge} />}
    </KontoSeite>
  );
}
