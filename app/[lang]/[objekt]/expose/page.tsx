import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { objektIds, ladeObjekt, SPRACHEN, t, pfad, haltUrl, flaeche, box, zahl, qm, type Sprache } from "@/lib/objekte";
import { woerter } from "@/lib/i18n";
import Grundriss, { RaumPlan } from "@/components/Grundriss";
import { Liste, Preiskopf, eckdaten, preise } from "@/components/Fakten";
import DruckKnopf from "@/components/DruckKnopf";

export async function generateStaticParams() {
  const ids = await objektIds();
  return SPRACHEN.flatMap((lang) => ids.map((objekt) => ({ lang, objekt })));
}
export const dynamicParams = false;

type P = { params: Promise<{ lang: string; objekt: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, objekt } = await params;
  const d = await ladeObjekt(objekt);
  return d ? { title: `${woerter(lang as Sprache).gesamtansicht} · ${t(d.objekt.titel, lang as Sprache)}` } : {};
}

/** Gesamtansicht: das ganze Objekt auf einer ruhigen Seite, auch zum Ausdrucken als PDF.
 *  Erreichbar aus der Lightbox jedes Raums im Rundgang. */
export default async function Expose({ params }: P) {
  const { lang, objekt } = await params;
  const d = await ladeObjekt(objekt);
  if (!d) notFound();
  const o = d.objekt;
  const s = lang as Sprache;
  const w = woerter(s);
  const ort = [o.adresse.stadtteil, o.adresse.ort].filter(Boolean).join(", ");
  const titelbild = d.frames.halt?.[o.raeume[0].id] ? haltUrl(o.id, "quer", o.raeume[0].id, d.frames.stand) : null;

  return (
    <main className="expose" style={o.akzent ? ({ "--akzent": o.akzent } as React.CSSProperties) : undefined}>
      <nav className="expose-nav nicht-drucken">
        <a href={`/${s}/${o.id}`} className="expose-zurueck">{w.zurueck}</a>
        <DruckKnopf text={w.exposeDrucken} />
      </nav>

      <section className="ex-seite ex-titel">
        {o.makler.logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="makler-logo" src={o.makler.logo} alt={o.makler.firma ?? o.makler.name} />
        )}
        {o.demo && <p className="demo">{w.demo}</p>}
        <p className="ort">{ort}</p>
        <h1>{t(o.titel, s)}</h1>
        <p className="kurz">{t(o.kurz, s)}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {titelbild && <img className="ex-titelbild" src={titelbild} alt="" />}
        <div className="ex-zwei">
          <div>
            <Preiskopf o={o} s={s} />
            <Liste zeilen={[...preise(o, s).slice(1), ...eckdaten(o, s, true)]} />
          </div>
          <div>
            <h2>{w.beschreibung}</h2>
            <p>{t(o.beschreibung, s)}</p>
            <h2>{w.ausstattung}</h2>
            <ul className="ausstattung">{o.ausstattung.map((a, k) => <li key={k}>{t(a, s)}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="ex-seite">
        <h2>{w.grundriss}</h2>
        <div className="plaene">
          {o.geschosse.map((g) => (
            <figure key={g.id}>
              <Grundriss objekt={o} geschoss={g.id} sprache={s} beschriftung />
              <figcaption>{t(g.name, s)}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      {o.raeume.map((r, i) => {
        const b = box(r.form);
        return (
          <section key={r.id} id={r.id} className="ex-seite ex-raum">
            <header className="ex-raum-kopf">
              <p className="ex-raum-zaehler">{w.raumVon(i + 1, o.raeume.length)}</p>
              <h2>{t(r.name, s)}</h2>
              <p className="ex-raum-mass zahl">{qm(flaeche(r.form), s, 2)} · {zahl(b.w, s, 2)} × {zahl(b.h, s, 2)} m{r.deckenhoehe ? ` · ${w.deckenhoehe} ${zahl(r.deckenhoehe, s, 2)} m` : ""}</p>
            </header>
            <div className="ex-zwei ex-raum-inhalt">
              <RaumPlan form={r.form} sprache={s} label={t(r.name, s)} />
              <div>
                <p className="ex-raum-satz">{t(r.satz, s)}</p>
                <p>{t(r.text, s)}</p>
                <ul className="merkmale">{r.merkmale.map((m, k) => <li key={k}>{t(m, s)}</li>)}</ul>
              </div>
            </div>
            <div className="ex-fotos">
              {r.fotos.map((f) => (
                <figure key={f.datei}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pfad(o.id, f.datei)} alt={t(f.alt, s)} />
                  <figcaption>{t(f.alt, s)}{f.quelle ? ` · ${f.quelle}` : ""}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        );
      })}

      <section className="ex-seite">
        <h2>{w.lage}</h2>
        <p>{t(o.lage.text, s)}</p>
        <ul className="wege">
          {o.lage.wege.map((x, k) => (
            <li key={k}><span>{t(x.ziel, s)}</span><span className="zahl">{x.minuten} {w.min}</span><span className="leise">{w.wegeArt[x.art]}</span></li>
          ))}
        </ul>
        <h2>{w.makler}</h2>
        <p className="makler-name">{o.makler.name}</p>
        <p>{[o.makler.firma, o.makler.telefon, o.makler.email].filter(Boolean).join(" · ")}</p>
        {o.quellen && <p className="leise klein">{w.quellen}: {t(o.quellen, s)}</p>}
      </section>
    </main>
  );
}
