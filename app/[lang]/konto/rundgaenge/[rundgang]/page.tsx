import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import KontoSeite, { ladeKonto } from "@/components/portal/KontoSeite";
import { Kennzahlen } from "@/components/portal/Rahmen";
import Verlauf from "@/components/portal/Verlauf";
import { pz, zahl } from "@/components/portal/KontoTabellen";
import { rundgaengeVon } from "@/lib/portal/ansicht";

export const metadata: Metadata = { title: "Rundgang", robots: { index: false } };
export const dynamic = "force-dynamic";
export const dynamicParams = true;

export default async function Seite({ params }: { params: Promise<{ lang: string; rundgang: string }> }) {
  const { lang, rundgang } = await params;
  const k = await ladeKonto(lang, `/de/konto/rundgaenge/${rundgang}`);
  if (!k.konto.objekte.includes(rundgang)) notFound();
  const [r] = await rundgaengeVon([rundgang], true);
  if (!r) notFound();
  const h = await headers();
  const basis = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const a = r.a;

  return (
    <KontoSeite
      k={k}
      aktiv="/de/konto/rundgaenge"
      zurueck={{ href: "/de/konto/rundgaenge", text: "Rundgänge" }}
      titel={r.titel}
      unter={<a href={`/de/${r.id}`} target="_blank" rel="noreferrer">{basis}/de/{r.id}</a>}
      aktionen={<a className="p-knopf klein" href={`/de/${r.id}`} target="_blank" rel="noreferrer">Rundgang öffnen</a>}
    >
      {!a ? <p className="p-hinweis">Die Zahlen sind gerade nicht abrufbar.</p> : (
        <>
          <Kennzahlen werte={[
            { name: "Aufrufe insgesamt", wert: zahl(a.aufrufe) },
            { name: "Letzte 30 Tage", wert: zahl(a.aufrufe30) },
            { name: "Bis zum Ende geschaut", wert: pz(a.ende, a.aufrufe) },
            { name: "Klicks zu Ihrer Seite", wert: zahl(a.klicks) },
            { name: "Am Handy", wert: pz(a.handy, a.aufrufe), unter: `am Rechner ${pz(a.rechner, a.aufrufe)}` },
          ]} />

          <section className="p-bereich">
            <h2>Verlauf</h2>
            <Verlauf tage={a.tage} />
          </section>

          <section className="p-bereich">
            <h2>Wie weit geschaut wird</h2>
            <p className="p-leise">Anteil der Aufrufe, die mindestens bis zu diesem Raum kommen.</p>
            {a.aufrufe === 0 ? <p className="p-leer">Noch keine Aufrufe.</p> : (
              <div className="p-tabelle-rahmen">
                <table className="p-tabelle p-weite">
                  <thead><tr><th>Raum</th><th className="p-zahl">Aufrufe</th><th className="p-zahl">Anteil</th><th aria-hidden="true"></th></tr></thead>
                  <tbody>
                    {r.raeume.map((name, i) => {
                      const n = a.bisRaum[i] ?? 0;
                      return (
                        <tr key={i}>
                          <td>{name}</td>
                          <td className="p-zahl">{zahl(n)}</td>
                          <td className="p-zahl">{pz(n, a.aufrufe)}</td>
                          <td className="p-anteil" aria-hidden="true"><span style={{ width: `${(n / a.aufrufe) * 100}%` }} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </KontoSeite>
  );
}
