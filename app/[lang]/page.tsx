import type { Metadata } from "next";
import { existsSync } from "node:fs";
import path from "node:path";
import { alleObjekte, DESIGNS, t, pfad, euro, type Sprache } from "@/lib/objekte";
import { woerter } from "@/lib/i18n";
import Logo from "@/components/Logo";

export const metadata: Metadata = { title: { absolute: "HomeView" } };

/** Vorschau der Fakten-Seite (tools/vorschau.js), sonst ein Standbild aus dem Video. */
function vorschau(id: string, raumId: string) {
  const datei = path.join(process.cwd(), "public", "vorschau", `${id}.webp`);
  return existsSync(datei) ? `/vorschau/${id}.webp` : pfad(id, `frames/halt/quer/${raumId}.webp`);
}

export default async function Start({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const s = lang as Sprache;
  const w = woerter(s);
  const liste = (await alleObjekte()).sort((a, b) => DESIGNS.indexOf(a.objekt.design) - DESIGNS.indexOf(b.objekt.design));
  const andere: Sprache = s === "de" ? "en" : "de";
  return (
    <main className="start">
      <header className="st-kopf">
        <h1><a href={`/${s}`}><Logo /></a></h1>
        <nav>
          <a href={`/${s}/verwaltung`}>{w.fuerMakler}</a>
          <a href={`/${andere}`} lang={andere}>{w.sprache}</a>
        </nav>
      </header>

      <video className="st-film" src="/start/rundgaenge.mp4" poster="/start/rundgaenge.webp" autoPlay muted loop playsInline aria-hidden="true" />

      <p className="st-satz">{w.startSatz}</p>

      <section className="st-designs" aria-labelledby="designs">
        <h2 id="designs">{w.startDesigns}</h2>
        <ol className="start-reihe">
          {liste.map(({ objekt: o }) => {
            const a = o.angebot;
            const preis = a.art === "kauf" ? euro(a.kaufpreis, s) : `${euro(a.kaltmiete, s)} ${w.proMonat}`;
            return (
              <li key={o.id}>
                <a href={`/${s}/${o.id}`} className="st-vorschau" tabIndex={-1} aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={vorschau(o.id, o.raeume[0].id)} alt="" loading="lazy" />
                </a>
                <p className="st-design">{w.designs[o.design]}</p>
                <h3><a href={`/${s}/${o.id}`}>{t(o.titel, s)}</a></h3>
                <p className="st-zeile">{[o.adresse.stadtteil, o.adresse.ort].filter(Boolean).join(", ")}, {preis}</p>
                <p className="st-andere">
                  {w.ansehenIn}{" "}
                  {DESIGNS.filter((d) => d !== o.design).map((d, k, l) => (
                    <span key={d}>
                      <a href={`/${s}/${o.id}?design=${d}`}>{w.designs[d]}</a>
                      {k < l.length - 2 ? ", " : k === l.length - 2 ? (s === "de" ? " oder " : " or ") : ""}
                    </span>
                  ))}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      <footer className="st-fuss">
        <p>{w.demo}. {w.quellenStart}</p>
        <p><a href={`/${s}/verwaltung`}>{w.fuerMakler}</a></p>
      </footer>
    </main>
  );
}
