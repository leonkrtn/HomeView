import type { Metadata } from "next";
import { alleObjekte, t, euro, flaeche, haltUrl, type Objekt, type FramesMeta, type Sprache } from "@/lib/objekte";
import { woerter } from "@/lib/i18n";
import { startText, KONTAKT_EMAIL } from "@/lib/startseite";
import Logo from "@/components/Logo";

type P = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params;
  const x = startText(lang as Sprache);
  return { title: { absolute: x.titel }, description: x.beschreibung };
}

/** Standbild des größten Raums: zeigt sofort, wie die Wohnung aussieht. */
function titelbild(o: Objekt, frames: FramesMeta) {
  const r = [...o.raeume]
    .sort((a, b) => flaeche(b.form) - flaeche(a.form))
    .find((x) => frames.halt?.[x.id]?.varianten.includes("quer"));
  return r ? haltUrl(o.id, "quer", r.id) : null;
}

function Pfeil() {
  return (
    <svg className="pfeil" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default async function Start({ params }: P) {
  const { lang } = await params;
  const s = lang as Sprache;
  const w = woerter(s);
  const x = startText(s);
  const liste = await alleObjekte();
  const andere: Sprache = s === "de" ? "en" : "de";
  const mail = `mailto:${KONTAKT_EMAIL}?subject=${encodeURIComponent(x.kontakt.betreff)}`;

  return (
    <main className="start">
      <header className="st-kopf">
        <a href={`/${s}`} className="st-marke" aria-label="HomeView"><Logo /></a>
        <nav>
          <a href="#beispiele">{x.nav.beispiele}</a>
          <a href="#ablauf">{x.nav.ablauf}</a>
          <a href={`/${andere}`} lang={andere} hrefLang={andere}>{w.sprache}</a>
          <a href="#kontakt" className="st-knopf klein">{x.nav.kontakt}</a>
        </nav>
      </header>

      <section className="st-held">
        <h1>{x.held.titel}</h1>
        <div className="st-held-unten">
          <p>{x.held.text}</p>
          <div className="st-knoepfe">
            {liste[0] && <a className="st-knopf" href={`/${s}/${liste[0].objekt.id}`}>{x.held.beispiel} <Pfeil /></a>}
            <a className="st-knopf zweit" href="#kontakt">{x.held.kontakt}</a>
          </div>
        </div>
        <video className="st-film" src="/start/rundgaenge.mp4" poster="/start/rundgaenge.webp" autoPlay muted loop playsInline aria-hidden="true" />
      </section>

      <section className="st-abschnitt" id="beispiele" aria-labelledby="beispiele-titel">
        <div className="st-abschnitt-kopf">
          <h2 id="beispiele-titel">{x.beispiele.titel}</h2>
          <p>{x.beispiele.text}</p>
        </div>
        <ul className="st-beispiele">
          {liste.map(({ objekt: o, frames }) => {
            const a = o.angebot;
            const preis = a.art === "kauf" ? euro(a.kaufpreis, s) : `${euro(a.kaltmiete, s)} ${w.proMonat}`;
            const bild = titelbild(o, frames);
            return (
              <li key={o.id}>
                <a href={`/${s}/${o.id}`} className="st-beispiel">
                  <span className="st-beispiel-bild">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {bild && <img src={bild} alt="" loading="lazy" />}
                    {o.makler.logo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="st-beispiel-logo" src={o.makler.logo} alt="" loading="lazy" />
                    )}
                  </span>
                  <span className="st-beispiel-titel">{t(o.titel, s)}</span>
                  <span className="st-beispiel-zeile">
                    {[o.adresse.stadtteil, o.adresse.ort].filter(Boolean).join(", ")} · {preis} · {x.beispiele.raeume(o.raeume.length)}
                  </span>
                  <span className="st-beispiel-los">{x.beispiele.ansehen} <Pfeil /></span>
                </a>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="st-abschnitt" aria-labelledby="vorteile-titel">
        <div className="st-abschnitt-kopf">
          <h2 id="vorteile-titel">{x.vorteile.titel}</h2>
        </div>
        <ul className="st-vorteile">
          {x.vorteile.liste.map((v) => (
            <li key={v.titel}>
              <h3>{v.titel}</h3>
              <p>{v.text}</p>
            </li>
          ))}
        </ul>
        <p className="st-crm">{x.vorteile.crm}</p>
      </section>

      <section className="st-abschnitt st-ablauf" id="ablauf" aria-labelledby="ablauf-titel">
        <div className="st-abschnitt-kopf">
          <h2 id="ablauf-titel">{x.ablauf.titel}</h2>
        </div>
        <ol className="st-schritte">
          {x.ablauf.schritte.map((v, i) => (
            <li key={v.titel}>
              <span className="st-schritt-nr" aria-hidden="true">{i + 1}</span>
              <h3>{v.titel}</h3>
              <p>{v.text}</p>
            </li>
          ))}
        </ol>
        <div className="st-inhalt">
          <h3>{x.inhalt.titel}</h3>
          <ul>
            {x.inhalt.liste.map((v) => <li key={v}>{v}</li>)}
          </ul>
        </div>
      </section>

      <section className="st-kontakt" id="kontakt" aria-labelledby="kontakt-titel">
        <h2 id="kontakt-titel">{x.kontakt.titel}</h2>
        <p>{x.kontakt.text}</p>
        <a className="st-knopf hell" href={mail}>{x.kontakt.knopf} <Pfeil /></a>
        <p className="st-kontakt-adresse"><a href={mail}>{KONTAKT_EMAIL}</a></p>
      </section>

      <footer className="st-fuss">
        <Logo />
        <p>{x.fuss}</p>
      </footer>
    </main>
  );
}
