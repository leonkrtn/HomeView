"use client";
// Am Ende des Rundgangs: das Objekt noch einmal so, wie man es aus Inseraten kennt. Fotos oben,
// daneben der Ansprechpartner, darunter Preis, Kosten, Eckdaten, Beschreibung, Räume, Grundriss
// und Lage. Scrollt über das stehende, unscharfe Bild des Abschlusses.
import { forwardRef } from "react";
import { type Objekt, type FramesMeta, type Sprache, t, pfad, flaeche, qm, zahl, euro } from "@/lib/objekt";
import { woerter } from "@/lib/i18n";
import Grundriss from "./Grundriss";
import { Liste, preise, eckdaten } from "./Fakten";
import { titelbild } from "./Einstieg";

interface Props {
  o: Objekt;
  frames: FramesMeta;
  s: Sprache;
  termine: boolean;
  rueckweg: string | null;
  onFoto: (raum: number, foto: number) => void;
  onRaum: (raum: number) => void;
  onTermin: () => void;
  onKlick: () => void;
  onVonVorn: () => void;
}

const Inserat = forwardRef<HTMLElement, Props>(function Inserat({ o, frames, s, termine, rueckweg, onFoto, onRaum, onTermin, onKlick, onVonVorn }, ref) {
  const w = woerter(s);
  const ort = [o.adresse.stadtteil, o.adresse.ort].filter(Boolean).join(", ");
  const adresse = [o.adresse.strasse, [o.adresse.plz, o.adresse.ort].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const firma = o.makler.firma ?? o.makler.name;
  const bild = titelbild(o, frames);
  const fotos = o.raeume.flatMap((r, i) => r.fotos.map((f, k) => ({ f, raum: i, foto: k })));
  const vorne = fotos.slice(0, 4);
  const a = o.angebot;
  const preis = a.art === "kauf" ? a.kaufpreis : a.kaltmiete;
  const geschossName = (id: string) => t(o.geschosse.find((g) => g.id === id)?.name, s);

  return (
    <section className="inserat" id="inserat" ref={ref} aria-label={w.alleAngaben}>
      <div className="ins-innen">
        {/* Fotos: Titelbild groß, daneben bis zu vier Fotos */}
        <div className="ins-galerie" data-anzahl={Math.min(vorne.length, 4)}>
          {bild && (
            <button type="button" className="ins-bild ins-titelbild" onClick={() => fotos[0] && onFoto(fotos[0].raum, fotos[0].foto)} aria-label={t(bild.raum.name, s)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={bild.src} alt={t(bild.raum.name, s)} loading="lazy" />
            </button>
          )}
          {vorne.map((x, k) => (
            <button key={x.f.datei} type="button" className="ins-bild" onClick={() => onFoto(x.raum, x.foto)} aria-label={`${t(x.f.alt, s)}, ${w.gross}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pfad(o.id, x.f.datei)} alt={t(x.f.alt, s)} loading="lazy" />
              {k === vorne.length - 1 && fotos.length > vorne.length && <span className="ins-mehr">{w.alleFotos(fotos.length)}</span>}
            </button>
          ))}
        </div>

        <div className="ins-raster">
          <div className="ins-haupt">
            {o.demo && <p className="demo">{w.demo}</p>}
            <p className="ins-ort">{adresse || ort}</p>
            <h2 className="ins-titel">{t(o.titel, s)}</h2>

            <dl className="ins-kern zahl">
              <div><dt>{a.art === "kauf" ? w.kauf : `${w.miete} ${w.proMonat}`}</dt><dd>{euro(preis, s)}</dd></div>
              <div><dt>{w.zimmer}</dt><dd>{zahl(o.eckdaten.zimmer, s)}</dd></div>
              <div><dt>{w.wohnflaeche}</dt><dd>{zahl(o.eckdaten.wohnflaeche, s)} m²</dd></div>
            </dl>

            <div className="ins-block">
              <h3>{w.kosten}</h3>
              <Liste zeilen={preise(o, s)} />
            </div>

            <div className="ins-block">
              <h3>{w.eckdaten}</h3>
              <Liste zeilen={eckdaten(o, s, true)} />
            </div>

            <div className="ins-block">
              <h3>{w.beschreibung}</h3>
              <p className="ins-text">{t(o.beschreibung, s)}</p>
            </div>

            {o.ausstattung.length > 0 && (
              <div className="ins-block">
                <h3>{w.ausstattung}</h3>
                <ul className="ausstattung">{o.ausstattung.map((x, k) => <li key={k}>{t(x, s)}</li>)}</ul>
              </div>
            )}

            <div className="ins-block">
              <h3>{w.raeumeUebersicht}</h3>
              <table className="ins-raeume">
                <thead>
                  <tr>
                    <th>{w.raum}</th>
                    {o.geschosse.length > 1 && <th>{w.geschoss}</th>}
                    <th className="zahl">{w.flaeche}</th>
                    <th className="zahl">{w.fotos}</th>
                  </tr>
                </thead>
                <tbody>
                  {o.raeume.map((r, i) => (
                    <tr key={r.id}>
                      <td><button type="button" onClick={() => onRaum(i)}>{t(r.name, s)}</button></td>
                      {o.geschosse.length > 1 && <td>{geschossName(r.geschoss)}</td>}
                      <td className="zahl">{qm(flaeche(r.form), s)}</td>
                      <td className="zahl">{r.fotos.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ins-block">
              <h3>{w.grundriss}</h3>
              <div className="ins-plaene">
                {o.geschosse.map((g) => (
                  <figure key={g.id}>
                    <Grundriss objekt={o} geschoss={g.id} sprache={s} beschriftung onRaum={onRaum} />
                    {o.geschosse.length > 1 && <figcaption>{t(g.name, s)}</figcaption>}
                  </figure>
                ))}
              </div>
            </div>

            <div className="ins-block">
              <h3>{w.lage}</h3>
              <p className="ins-text">{t(o.lage.text, s)}</p>
              {o.lage.wege.length > 0 && (
                <ul className="wege">
                  {o.lage.wege.map((x, k) => (
                    <li key={k}><span>{t(x.ziel, s)}</span><span className="zahl">{x.minuten} {w.min}</span><span className="leise">{w.wegeArt[x.art]}</span></li>
                  ))}
                </ul>
              )}
              <p className="leise ins-klein">{w.lageUngefaehr}</p>
            </div>

            {o.quellen && <p className="leise ins-klein">{w.quellen}: {t(o.quellen, s)}</p>}
          </div>

          {/* Ansprechpartner: bleibt am Rechner beim Scrollen stehen */}
          <aside className="ins-kontakt">
            <div className="ins-kontakt-innen">
              {o.makler.logo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img className="ins-logo" src={o.makler.logo} alt={firma} />
                : <p className="ins-firma">{firma}</p>}
              <h3>{w.makler}</h3>
              <p className="ins-name">{o.makler.name}</p>
              {o.makler.firma && <p className="leise">{o.makler.firma}</p>}
              <div className="ins-wege">
                {termine && <button type="button" className="haupt" onClick={onTermin}>{w.termin}</button>}
                {o.makler.telefon && <a className={termine ? "leise-knopf" : "haupt"} href={`tel:${o.makler.telefon.replace(/[^+\d]/g, "")}`}>{w.anrufen} <span className="zahl">{o.makler.telefon}</span></a>}
                {o.makler.email && <a className="leise-knopf" href={`mailto:${o.makler.email}`}>{w.schreiben}</a>}
                {rueckweg && <a className="leise-knopf" href={rueckweg} onClick={onKlick}>{o.makler.website ? w.zurWebsite(firma) : w.zurUebersicht}</a>}
              </div>
              <p className="ins-links">
                <a href={`/${s}/${o.id}/expose`}>{w.expose}</a>
                <button type="button" onClick={onVonVorn}>{w.vonVorn}</button>
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
});

export default Inserat;
