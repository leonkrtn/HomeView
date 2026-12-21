// Fakten-Seite am Anfang des Rundgangs, auf weißem Grund. Jedes Design hat einen eigenen Aufbau,
// nicht nur eine andere Schrift.
import { type Objekt, type FramesMeta, type Sprache, type Design, t, haltUrl, flaeche, zahl, euro, warmmiete } from "@/lib/objekt";
import { woerter } from "@/lib/i18n";
import Grundriss from "./Grundriss";

interface Props {
  o: Objekt;
  frames: FramesMeta;
  s: Sprache;
  design: Design;
  designQuery: string;
}

/** Standbild eines Raums aus dem Video (gehört sicher zur selben Wohnung). */
function standbild(o: Objekt, frames: FramesMeta, raumId: string, variante: "quer" | "hoch" = "quer") {
  return frames.halt?.[raumId]?.varianten.includes(variante) ? haltUrl(o.id, variante, raumId) : null;
}

/** Räume nach Fläche, größter zuerst. */
function nachGroesse(o: Objekt) {
  return [...o.raeume].sort((a, b) => flaeche(b.form) - flaeche(a.form));
}

/** Eckdaten als ein, zwei Sätze statt als Tabelle. */
export function eckdatenSatz(o: Objekt, s: Sprache) {
  const e = o.eckdaten;
  if (s === "de") {
    const teile = [`${zahl(e.wohnflaeche, s)} m² Wohnfläche, ${zahl(e.zimmer, s)} Zimmer`];
    if (e.etage) teile[0] += `, ${t(e.etage, s)}`;
    let satz = teile[0] + ".";
    if (e.grundstueck) satz += ` ${zahl(e.grundstueck, s)} m² Grundstück.`;
    const rest = [e.baujahr ? `Baujahr ${e.baujahr}` : "", e.bezug ? `Bezug ${t(e.bezug, s)}` : ""].filter(Boolean);
    if (rest.length) satz += ` ${rest.join(", ")}.`;
    return satz;
  }
  let satz = `${zahl(e.wohnflaeche, s)} m² of living space, ${zahl(e.zimmer, s)} rooms`;
  if (e.etage) satz += `, ${t(e.etage, s).toLowerCase()}`;
  satz += ".";
  if (e.grundstueck) satz += ` ${zahl(e.grundstueck, s)} m² plot.`;
  const rest = [e.baujahr ? `Built ${e.baujahr}` : "", e.bezug ? `available ${t(e.bezug, s)}` : ""].filter(Boolean);
  if (rest.length) satz += ` ${rest.join(", ")}.`;
  return satz;
}

function hauptpreis(o: Objekt, s: Sprache) {
  const a = o.angebot;
  return a.art === "kauf" ? euro(a.kaufpreis, s) : euro(a.kaltmiete, s);
}

function preisZusatz(o: Objekt, s: Sprache) {
  const w = woerter(s);
  const a = o.angebot;
  if (a.art === "kauf") return `${w.kauf}, ${euro(Math.round(a.kaufpreis / o.eckdaten.wohnflaeche), s)} ${w.proQm}`;
  return `${w.miete} ${w.proMonat}, ${w.warmmiete} ${euro(warmmiete(o), s)}`;
}

/** Standbild mit leicht beschnittenem Rand (manche Videos haben schwarze Kanten). */
function Still({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`still ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} />
    </div>
  );
}

function Logo({ o }: { o: Objekt }) {
  if (!o.makler.logo) return <span className="makler-text">{o.makler.firma ?? o.makler.name}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="makler-logo" src={o.makler.logo} alt={o.makler.firma ?? o.makler.name} />;
}

function Leiste({ o, s, designQuery }: { o: Objekt; s: Sprache; designQuery: string }) {
  const w = woerter(s);
  const andere: Sprache = s === "de" ? "en" : "de";
  return (
    <header className="ein-leiste">
      <Logo o={o} />
      <nav>
        <a href={`/${s}/${o.id}/expose${designQuery}`}>{w.expose}</a>
        <a href={`/${andere}/${o.id}${designQuery}`} lang={andere}>{w.sprache}</a>
        <a href={`/${s}`}>{w.alleObjekte}</a>
      </nav>
    </header>
  );
}

const ortVon = (o: Objekt) => [o.adresse.stadtteil, o.adresse.ort].filter(Boolean).join(", ");

// ---------- Magazin: großes Bild über den Rand, Titel ragt ins Bild, Zahlen erst später ----------
function Magazin({ o, frames, s, designQuery }: Props) {
  const w = woerter(s);
  const gross = nachGroesse(o);
  const bild = standbild(o, frames, gross[0].id);
  return (
    <div className="ein ein-magazin">
      <Leiste o={o} s={s} designQuery={designQuery} />
      <p className="em-ort">{ortVon(o)}</p>
      <h1>{t(o.titel, s)}</h1>
      {bild && (
        <Still className="em-bild" src={bild} alt={t(gross[0].name, s)} />
      )}
      <div className="em-text">
        <p className="em-kurz">{t(o.kurz, s)}</p>
        <p className="em-daten">{eckdatenSatz(o, s)}</p>
        <p className="em-beschreibung">{t(o.beschreibung, s)}</p>
      </div>
      <p className="em-preis">
        <span className="em-preis-wert">{hauptpreis(o, s)}</span>
        <span className="em-preis-zusatz">{preisZusatz(o, s)}</span>
      </p>
      {o.demo && <p className="demo">{w.demo}</p>}
    </div>
  );
}

// ---------- Bauplan: Grundriss nimmt die halbe Seite ein, Daten im Schriftfeld ----------
function Bauplan({ o, s, designQuery }: Props) {
  const w = woerter(s);
  const e = o.eckdaten;
  const a = o.angebot;
  return (
    <div className="ein ein-bauplan">
      <div className="eb-plaene">
        {o.geschosse.map((g) => (
          <figure key={g.id}>
            <Grundriss objekt={o} geschoss={g.id} sprache={s} beschriftung />
            {o.geschosse.length > 1 && <figcaption>{t(g.name, s)}</figcaption>}
          </figure>
        ))}
      </div>
      <div className="eb-rechts">
        <Leiste o={o} s={s} designQuery={designQuery} />
        <div className="eb-text">
          <h1>{t(o.titel, s)}</h1>
          <p className="eb-kurz">{t(o.kurz, s)}</p>
          <p className="eb-beschreibung">{t(o.beschreibung, s)}</p>
        </div>
        <table className="schriftfeld">
          <tbody>
            <tr>
              <td colSpan={3}><span>{s === "de" ? "Objekt" : "Property"}</span>{t(o.titel, s)}</td>
            </tr>
            <tr>
              <td colSpan={2}><span>{s === "de" ? "Ort" : "Location"}</span>{ortVon(o)}</td>
              <td><span>{w.baujahr}</span>{e.baujahr ?? "–"}</td>
            </tr>
            <tr>
              <td><span>{w.wohnflaeche}</span>{zahl(e.wohnflaeche, s)} m²</td>
              <td><span>{w.zimmer}</span>{zahl(e.zimmer, s)}</td>
              <td><span>{w.etage}</span>{t(e.etage, s)}</td>
            </tr>
            <tr className="sf-preis">
              <td colSpan={2}><span>{a.art === "kauf" ? w.kauf : `${w.miete} ${w.proMonat}`}</span>{hauptpreis(o, s)}</td>
              <td><span>{w.bezug}</span>{t(e.bezug, s)}</td>
            </tr>
            <tr>
              <td colSpan={2}><span>{s === "de" ? "Makler" : "Agent"}</span>{[o.makler.firma, o.makler.name].filter(Boolean).join(", ")}</td>
              <td><span>{s === "de" ? "Räume im Rundgang" : "Rooms in the tour"}</span>{o.raeume.length}</td>
            </tr>
          </tbody>
        </table>
        {o.demo && <p className="demo">{w.demo}</p>}
      </div>
    </div>
  );
}

// ---------- Wohnlich: kleinere Schrift, Bilder in verschiedenen Größen, leicht versetzt ----------
function Wohnlich({ o, frames, s, designQuery }: Props) {
  const w = woerter(s);
  const bilder = o.raeume
    .map((r) => ({ r, quer: standbild(o, frames, r.id), hoch: standbild(o, frames, r.id, "hoch") }))
    .filter((b) => b.quer);
  const [a, b, c] = [bilder[0], bilder[2] ?? bilder[1], bilder[1]];
  return (
    <div className="ein ein-wohnlich">
      <Leiste o={o} s={s} designQuery={designQuery} />
      <div className="ew-flaeche">
        {a && <Still className="ew-a" src={a.quer!} alt={t(a.r.name, s)} />}
        <div className="ew-titel">
          <p className="ew-ort">{ortVon(o)}</p>
          <h1>{t(o.titel, s)}</h1>
          <p>{t(o.kurz, s)}</p>
        </div>
        {c?.hoch && <Still className="ew-c" src={c.hoch} alt={t(c.r.name, s)} />}
        <div className="ew-daten">
          <p className="ew-preis">{hauptpreis(o, s)} <span>{o.angebot.art === "kauf" ? w.kauf : `${w.miete} ${w.proMonat}`}</span></p>
          <p>{eckdatenSatz(o, s)}</p>
          <p className="ew-beschreibung">{t(o.beschreibung, s)}</p>
          {o.demo && <p className="demo">{w.demo}</p>}
        </div>
        {b && b !== a && <Still className="ew-b" src={b.quer!} alt={t(b.r.name, s)} />}
      </div>
    </div>
  );
}

// ---------- Magazin und Plan: riesiger Preis, Bild läuft links aus dem Bild, Zahlen auf Haarlinien ----------
function Mix({ o, frames, s, designQuery }: Props) {
  const w = woerter(s);
  const gross = nachGroesse(o);
  const bild = standbild(o, frames, gross[0].id);
  const e = o.eckdaten;
  const zahlen: [string, string][] = [
    [w.wohnflaeche, `${zahl(e.wohnflaeche, s)} m²`],
    [w.zimmer, zahl(e.zimmer, s)],
    ...(e.baujahr ? [[w.baujahr, String(e.baujahr)] as [string, string]] : []),
    ...(e.bezug ? [[w.bezug, t(e.bezug, s)] as [string, string]] : []),
  ];
  return (
    <div className="ein ein-mix">
      <Leiste o={o} s={s} designQuery={designQuery} />
      <div className="mx-kopf">
        <h1>{t(o.titel, s)}</h1>
        <p className="mx-ort">{ortVon(o)}, {t(e.etage, s)}</p>
      </div>
      <p className="mx-preis">
        <span className="mx-preis-wert">{hauptpreis(o, s)}</span>
        <span className="mx-preis-zusatz">{preisZusatz(o, s)}</span>
      </p>
      <dl className="mx-zahlen">
        {zahlen.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      <div className="mx-unten">
        {bild && <Still className="mx-bild" src={bild} alt={t(gross[0].name, s)} />}
        <div className="mx-text">
          <p className="mx-kurz">{t(o.kurz, s)}</p>
          <p>{t(o.beschreibung, s)}</p>
          {o.demo && <p className="demo">{w.demo}</p>}
        </div>
      </div>
    </div>
  );
}

export default function Einstieg(p: Props) {
  switch (p.design) {
    case "bauplan": return <Bauplan {...p} />;
    case "wohnlich": return <Wohnlich {...p} />;
    case "mix": return <Mix {...p} />;
    default: return <Magazin {...p} />;
  }
}
