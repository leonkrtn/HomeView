import type { Metadata } from "next";
import KontoSeite, { ladeKonto } from "@/components/portal/KontoSeite";
import { Kennzahlen } from "@/components/portal/Rahmen";
import { NeuesProjekt } from "@/components/portal/KontoTeile";
import { ProjektTabelle, RundgangTabelle, pz, zahl } from "@/components/portal/KontoTabellen";
import { projektZeile, rundgaengeVon } from "@/lib/portal/ansicht";

export const metadata: Metadata = { title: "Ihr Konto", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const k = await ladeKonto(lang, "/de/konto");
  const [rundgaenge, projekte] = await Promise.all([
    rundgaengeVon(k.konto.objekte, true),
    Promise.all(k.projekte.map((e) => projektZeile(e, k.konto.name))),
  ]);
  const offen = projekte.filter((p) => p.stand !== "online");
  const mitZahlen = rundgaenge.filter((r) => r.a);
  const summe = (f: (a: NonNullable<(typeof rundgaenge)[number]["a"]>) => number) => mitZahlen.reduce((n, r) => n + f(r.a!), 0);
  const aufrufe = summe((a) => a.aufrufe);

  return (
    <KontoSeite
      k={k}
      pfad="/de/konto"
      titel={`Guten Tag, ${k.konto.name}`}
      unter={k.konto.firma}
      aktionen={<NeuesProjekt klein />}
    >
      {rundgaenge.length > 0 && (
        <Kennzahlen werte={[
          { name: "Aufrufe, letzte 30 Tage", wert: zahl(summe((a) => a.aufrufe30)) },
          { name: "Aufrufe insgesamt", wert: zahl(aufrufe) },
          { name: "Bis zum Ende geschaut", wert: pz(summe((a) => a.ende), aufrufe) },
          { name: "Klicks zu Ihrer Seite", wert: zahl(summe((a) => a.klicks)) },
          { name: "Rundgänge online", wert: zahl(rundgaenge.length), href: "/de/konto/rundgaenge" },
        ]} />
      )}

      <section className="p-bereich">
        <div className="p-bereich-kopf">
          <h2>Offene Projekte</h2>
          {projekte.length > 0 && <a href="/de/konto/projekte">Alle Projekte</a>}
        </div>
        {offen.length === 0 ? (
          <p className="p-leer">Kein offenes Projekt. Für ein neues Objekt legen Sie ein Projekt an: Angaben, Video und Fotos, dann einreichen.</p>
        ) : <ProjektTabelle projekte={offen} />}
      </section>

      <section className="p-bereich">
        <div className="p-bereich-kopf">
          <h2>Rundgänge</h2>
          {rundgaenge.length > 0 && <a href="/de/konto/rundgaenge">Alle Zahlen</a>}
        </div>
        {rundgaenge.length === 0 ? (
          <p className="p-leer">Noch kein Rundgang online. Sobald einer fertig ist, stehen hier der Link und die Zahlen dazu.</p>
        ) : <RundgangTabelle rundgaenge={rundgaenge} kurz />}
      </section>
    </KontoSeite>
  );
}
