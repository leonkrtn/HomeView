import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import Kopf from "@/components/portal/Kopf";
import { NeuesProjekt, PasswortAendern } from "@/components/portal/KontoTeile";
import { angemeldetesKonto } from "@/lib/portal/wache";
import { einreichungenVon } from "@/lib/portal/daten";
import { STAND_TEXT } from "@/lib/portal/typen";
import { ladeObjekt, t } from "@/lib/objekte";
import { auswerten, type Auswertung } from "@/lib/statistik";

export const metadata: Metadata = { title: "Ihr Konto", robots: { index: false } };
export const dynamic = "force-dynamic";

const pz = (teil: number, ganz: number) => (ganz ? `${Math.round((teil / ganz) * 100)} %` : "–");
const n = (x: number) => x.toLocaleString("de-DE");
const tag = (iso: string) => new Date(iso).toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric" });

function Zahlen({ a, raeume }: { a: Auswertung; raeume: string[] }) {
  return (
    <>
      <dl className="p-zahlen">
        <div><dt>Aufrufe</dt><dd>{n(a.aufrufe)}</dd></div>
        <div><dt>letzte 30 Tage</dt><dd>{n(a.aufrufe30)}</dd></div>
        <div><dt>bis zum Ende geschaut</dt><dd>{pz(a.ende, a.aufrufe)}</dd></div>
        <div><dt>Klicks zu Ihrer Seite</dt><dd>{n(a.klicks)}</dd></div>
        <div><dt>Handy · Rechner</dt><dd>{pz(a.handy, a.aufrufe)} · {pz(a.rechner, a.aufrufe)}</dd></div>
      </dl>
      {a.aufrufe > 0 && (
        <table className="p-weit">
          <caption>Wie weit geschaut wird: Anteil der Aufrufe, die bis zu diesem Raum kommen</caption>
          <tbody>
            {raeume.map((r, i) => (
              <tr key={i}><th scope="row">{r}</th><td>{pz(a.bisRaum[i] ?? 0, a.aufrufe)}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== "de") redirect("/de/konto");
  let konto;
  try {
    konto = await angemeldetesKonto();
  } catch {
    konto = null;
  }
  if (!konto) redirect("/de/anmelden");

  const h = await headers();
  const basis = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const projekte = await einreichungenVon(konto.id);
  const rundgaenge = (await Promise.all(konto.objekte.map(async (id) => {
    const d = await ladeObjekt(id);
    if (!d) return null;
    const a = await auswerten(id, d.objekt.raeume.length).catch(() => null);
    return { id, titel: t(d.objekt.titel, "de"), raeume: d.objekt.raeume.map((r) => t(r.name, "de")), a };
  }))).filter((x) => !!x);

  return (
    <main className="portal">
      <Kopf rolle="makler" links={[{ href: "/de", text: "Startseite" }]} />
      <div className="p-inhalt">
        <h1>Guten Tag, {konto.name}</h1>
        <p className="p-einleitung">{konto.firma}</p>

        <section className="p-abschnitt">
          <h2>Ihre Rundgänge</h2>
          {rundgaenge.length === 0 ? (
            <p className="p-leise">Noch kein Rundgang online. Sobald einer fertig ist, stehen hier der Link und die Zahlen dazu.</p>
          ) : (
            <ul className="p-liste">
              {rundgaenge.map((r) => (
                <li key={r.id}>
                  <div className="p-liste-kopf">
                    <strong>{r.titel}</strong>
                    <span className="p-stand" data-stand="online">Online</span>
                  </div>
                  <p className="p-link"><a href={`/de/${r.id}`} target="_blank" rel="noreferrer">{basis}/de/{r.id}</a></p>
                  {r.a ? <Zahlen a={r.a} raeume={r.raeume} /> : <p className="p-leise">Zahlen sind gerade nicht abrufbar.</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="p-leise p-fussnote">Gezählt wird ohne Cookies und ohne IP-Adressen. Jeder Seitenaufruf zählt einmal.</p>
        </section>

        <section className="p-abschnitt">
          <h2>Projekte</h2>
          {projekte.length > 0 && (
            <ul className="p-liste">
              {projekte.map((p) => (
                <li key={p.id}>
                  <div className="p-liste-kopf">
                    <strong><a href={`/de/konto/${p.id}`}>{p.daten.titel || "Neues Projekt ohne Titel"}</a></strong>
                    <span className="p-stand" data-stand={p.stand}>{STAND_TEXT[p.stand]}</span>
                    <span className="p-leise">{p.eingereicht ? `eingereicht ${tag(p.eingereicht)}` : `angelegt ${tag(p.erstellt)}`}</span>
                  </div>
                  <p className="p-leise">
                    {p.stand === "entwurf" && "Noch nicht eingereicht. Angaben ergänzen, Video und Fotos hochladen, dann einreichen."}
                    {p.stand === "eingereicht" && "Liegt bei uns. Bis wir anfangen, können Sie noch ändern."}
                    {p.stand === "in_arbeit" && "Wir bauen den Rundgang."}
                    {p.stand === "online" && p.objektId && <>Online unter <a href={`/de/${p.objektId}`}>{basis}/de/{p.objektId}</a></>}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <NeuesProjekt />
        </section>

        <section className="p-abschnitt">
          <h2>Zugang</h2>
          <p className="p-leise">Angemeldet als {konto.email}</p>
          <PasswortAendern />
        </section>
      </div>
    </main>
  );
}
