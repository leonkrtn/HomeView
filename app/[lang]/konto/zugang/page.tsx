import type { Metadata } from "next";
import KontoSeite, { ladeKonto } from "@/components/portal/KontoSeite";
import { PasswortAendern } from "@/components/portal/KontoTeile";
import { datumZeit } from "@/components/portal/api";

export const metadata: Metadata = { title: "Zugang", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const k = await ladeKonto(lang, "/de/konto/zugang");
  const { konto } = k;
  return (
    <KontoSeite k={k} pfad="/de/konto/zugang" titel="Zugang">
      <section className="p-bereich p-erster">
        <h2>Konto</h2>
        <dl className="p-daten p-schmal">
          <div><dt>Name</dt><dd>{konto.name}</dd></div>
          {konto.firma && <div><dt>Firma</dt><dd>{konto.firma}</dd></div>}
          <div><dt>E-Mail für die Anmeldung</dt><dd>{konto.email}</dd></div>
          {konto.letzteAnmeldung && <div><dt>Letzte Anmeldung</dt><dd>{datumZeit(konto.letzteAnmeldung)}</dd></div>}
        </dl>
        <p className="p-leise p-unter-box">Soll sich etwas davon ändern, schreiben Sie uns kurz.</p>
      </section>
      <section className="p-bereich">
        <h2>Passwort ändern</h2>
        <p className="p-leise">Danach sind alle anderen Geräte abgemeldet.</p>
        <div className="p-box p-schmal"><PasswortAendern /></div>
      </section>
    </KontoSeite>
  );
}
