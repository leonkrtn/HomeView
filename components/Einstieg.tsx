// Startseite eines Rundgangs auf weißem Grund: Titel, Bild, Preis, Eckdaten, Beschreibung.
// Ein einziger Aufbau für alle Objekte; der Makler bringt Logo und Akzentfarbe mit.
import { type Objekt, type Darstellung, type FramesMeta, type Sprache, t, haltUrl, flaeche } from "@/lib/objekt";
import { woerter } from "@/lib/i18n";
import { Liste, Preiskopf, eckdaten, preise } from "./Fakten";

interface Props {
  o: Objekt;
  frames: FramesMeta;
  s: Sprache;
  fortschritt: number;
  frei: boolean;
  fehler: boolean;
  onStart: () => void;
  darstellung: Darstellung;
  onDarstellung: (d: Darstellung) => void;
}

/** Standbild des größten Raums aus dem Video (gehört sicher zur selben Wohnung). */
function titelbild(o: Objekt, frames: FramesMeta) {
  const raeume = [...o.raeume].sort((a, b) => flaeche(b.form) - flaeche(a.form));
  const r = raeume.find((x) => frames.halt?.[x.id]?.varianten.includes("quer"));
  return r ? { src: haltUrl(o.id, "quer", r.id), raum: r } : null;
}

export default function Einstieg({ o, frames, s, fortschritt, frei, fehler, onStart, darstellung, onDarstellung }: Props) {
  const w = woerter(s);
  const andere: Sprache = s === "de" ? "en" : "de";
  const bild = titelbild(o, frames);
  const ort = [o.adresse.stadtteil, o.adresse.ort].filter(Boolean).join(", ");
  const fotos = o.raeume.reduce((n, r) => n + r.fotos.length, 0);
  const firma = o.makler.firma ?? o.makler.name;

  const start = (
    <button type="button" className="start-knopf" onClick={onStart} aria-disabled={!frei} data-laedt={!frei ? "" : undefined}>
      <span className="start-knopf-text">{fehler ? w.ladeFehler : frei ? w.rundgangStarten : w.rundgangLaedt(fortschritt)}</span>
      {!frei && !fehler && <span className="start-knopf-balken" style={{ transform: `scaleX(${fortschritt / 100})` }} aria-hidden="true" />}
      {frei && (
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v11M4 9l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      )}
    </button>
  );

  return (
    <div className="ein">
      <header className="ein-kopf">
        {o.makler.logo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img className="ein-logo" src={o.makler.logo} alt={firma} />
          : <span className="ein-firma">{firma}</span>}
        <a href={`/${andere}/${o.id}${darstellung === "film" ? "?darstellung=film" : ""}`} lang={andere} hrefLang={andere}>{w.sprache}</a>
      </header>

      <div className="ein-titel">
        <div>
          <p className="ein-ort">{ort}</p>
          <h1>{t(o.titel, s)}</h1>
          <p className="ein-kurz">{t(o.kurz, s)}</p>
        </div>
        <div className="ein-start">
          {start}
          <p className="ein-umfang">{w.umfang(o.raeume.length, fotos)}</p>
          {/* Wie der Rundgang aussieht: Infokarte oder Film (Inhalt direkt auf dem Video) */}
          <div className="ein-ansicht" role="radiogroup" aria-label={w.ansicht}>
            <span>{w.ansicht}</span>
            {(["karte", "film"] as const).map((d) => (
              <button key={d} type="button" role="radio" aria-checked={darstellung === d} onClick={() => onDarstellung(d)}>
                {d === "karte" ? w.ansichtKarte : w.ansichtFilm}
              </button>
            ))}
          </div>
        </div>
      </div>

      {bild && (
        <figure className="ein-bild">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bild.src} alt={t(bild.raum.name, s)} fetchPriority="high" />
        </figure>
      )}

      <div className="ein-daten">
        <div className="ein-text">
          <h2>{w.beschreibung}</h2>
          <p>{t(o.beschreibung, s)}</p>
          {o.ausstattung.length > 0 && (
            <>
              <h2>{w.ausstattung}</h2>
              <ul className="ein-ausstattung">{o.ausstattung.map((a, k) => <li key={k}>{t(a, s)}</li>)}</ul>
            </>
          )}
        </div>
        <div className="ein-zahlen">
          <Preiskopf o={o} s={s} />
          <Liste zeilen={[...preise(o, s).slice(1), ...eckdaten(o, s, true)]} />
        </div>
      </div>

      <footer className="ein-fuss">
        {start}
        <p className="leise">
          {o.demo && <>{w.demo}. </>}
          {o.quellen && <>{w.quellen}: {t(o.quellen, s)}</>}
        </p>
      </footer>
    </div>
  );
}
