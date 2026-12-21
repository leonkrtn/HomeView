import type { Metadata } from "next";
import { alleObjekte, DESIGNS, t, pfad, bildUrl, zahl, type Sprache } from "@/lib/objekte";
import { woerter } from "@/lib/i18n";
import { Preiskopf } from "@/components/Fakten";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: { absolute: "HomeView" } };

export default async function Uebersicht({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const s = lang as Sprache;
  const w = woerter(s);
  const liste = await alleObjekte();
  const andere: Sprache = s === "de" ? "en" : "de";
  return (
    <main className="uebersicht">
      <header className="ue-kopf">
        <h1><Logo /></h1>
        <nav>
          <a href={`/${s}/verwaltung`}>{s === "de" ? "Für Makler" : "For agents"}</a>
          <a href={`/${andere}`} lang={andere}>{w.sprache}</a>
        </nav>
      </header>
      <section className="ue-intro">
        <h2>{w.uebersichtTitel}</h2>
        <p>{w.uebersichtText}</p>
      </section>
      <ol className="ue-liste">
        {liste.map(({ objekt: o, frames }, i) => {
          const r = o.raeume[0];
          const bild = frames.halt?.[r.id]
            ? pfad(o.id, `frames/halt/quer/${r.id}.webp`)
            : bildUrl(o.id, "1920", Math.floor(r.halt * frames.fps));
          return (
            <li key={o.id} className="ue-objekt">
              <a href={`/${s}/${o.id}`} className="ue-bild">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={bild} alt="" loading={i < 2 ? "eager" : "lazy"} />
              </a>
              <div className="ue-text">
                <p className="ue-design">
                  <span className="zahl">{String(i + 1).padStart(2, "0")}</span> {w.design} {w.designs[o.design]}
                </p>
                <h2><a href={`/${s}/${o.id}`}>{t(o.titel, s)}</a></h2>
                <p className="ue-ort">{[o.adresse.stadtteil, o.adresse.ort].join(", ")}</p>
                <p>{t(o.kurz, s)}</p>
                <Preiskopf o={o} s={s} />
                <p className="ue-zahlen zahl">
                  {zahl(o.eckdaten.wohnflaeche, s)} m² · {o.eckdaten.zimmer} {w.zimmer} · {o.raeume.length} {o.raeume.length === 1 ? w.raum : w.raeume} {w.imRundgang}
                </p>
                <p className="ue-designtext leise">{w.designText[o.design]}</p>
                <p className="ue-andere">
                  {w.ansehenIn}{" "}
                  {DESIGNS.filter((d) => d !== o.design).map((d, k) => (
                    <span key={d}>
                      {k > 0 && ", "}
                      <a href={`/${s}/${o.id}?design=${d}`}>{w.designs[d]}</a>
                    </span>
                  ))}
                </p>
                <div className="ue-fuss-zeile">
                  <a className="haupt" href={`/${s}/${o.id}`}>{w.rundgangStarten}</a>
                  {o.makler.logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="ue-makler" src={o.makler.logo} alt={o.makler.firma ?? o.makler.name} loading="lazy" />
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <footer className="ue-fuss leise">
        {w.demo}. {s === "de" ? "Videos und Fotos: Pexels, freie Lizenz." : "Videos and photos: Pexels, free licence."}{" "}
        <a href={`/${s}/verwaltung`}>{s === "de" ? "Verwaltung für Makler" : "Agent dashboard"}</a>
      </footer>
    </main>
  );
}
