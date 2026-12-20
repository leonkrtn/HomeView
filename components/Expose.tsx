import type { WohnungConfig } from "@/lib/typen";
import { euro, initialen, zahl } from "@/lib/typen";

/** Alle Angaben zur Wohnung: im Panel während der Tour und am Seitenende */
export default function Expose({ slug, config: c }: { slug: string; config: WohnungConfig }) {
  const m = c.makler;
  const eck: [string, string][] = [
    [c.preisArt ?? "Preis", c.preis],
    ...(c.preisWert ? [["Preis pro m²", euro(c.preisWert / c.flaeche)] as [string, string]] : []),
    ["Wohnfläche", `${zahl(c.flaeche)} m²`],
    ["Zimmer", String(c.zimmer)],
    ["Etage", c.etage],
    ...(c.details ?? []),
  ];
  const maxQm = Math.max(...c.raeume.map((r) => r.qm));
  const summe = c.raeume.reduce((s, r) => s + r.qm, 0);
  const anfrage =
    `mailto:${m.email ?? ""}?subject=${encodeURIComponent("Anfrage: " + c.titel)}` +
    `&body=${encodeURIComponent(`Guten Tag,\n\nich interessiere mich für die Wohnung „${c.titel}“ (${c.adresse}) und bitte um einen Besichtigungstermin.\n\n`)}`;

  return (
    <div className="expose">
      {c.demo && <p className="demo">Beispielwohnung · alle Angaben frei erfunden</p>}
      <h2 className="serif">{c.titel}</h2>
      <p className="ex-ort">{c.adresse}</p>
      {c.kurz && <p className="ex-kurz">{c.kurz}</p>}

      <dl className="ex-eck">
        {eck.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>

      {c.beschreibung && (
        <section>
          <h3>Beschreibung</h3>
          <p>{c.beschreibung}</p>
        </section>
      )}

      <section>
        <h3>Räume im Rundgang</h3>
        <ul className="ex-raeume">
          {c.raeume.map((r) => (
            <li key={r.name}>
              <span>{r.name}</span>
              <span className="ex-balken"><i style={{ width: `${(r.qm / maxQm) * 100}%` }} /></span>
              <span className="ex-qm">{zahl(r.qm)} m²</span>
            </li>
          ))}
        </ul>
        <p className="ex-fuss">
          {zahl(summe)} m² im Rundgang von {zahl(c.flaeche)} m² Wohnfläche
        </p>
      </section>

      {c.ausstattung?.length ? (
        <section>
          <h3>Ausstattung</h3>
          <ul className="ex-tags">{c.ausstattung.map((a) => <li key={a}>{a}</li>)}</ul>
        </section>
      ) : null}

      <section className="ex-makler">
        <h3>Besichtigung vereinbaren</h3>
        <div className="makler">
          <div
            className="foto"
            style={m.foto ? { backgroundImage: `url("/wohnungen/${slug}/${encodeURI(m.foto)}")` } : undefined}
          >
            {m.foto ? "" : initialen(m.name)}
          </div>
          <div>
            <p className="serif name">{m.name}</p>
            {m.firma && <p>{m.firma}</p>}
            <p>
              {m.telefon && <a href={`tel:${m.telefon.replace(/[^+\d]/g, "")}`}>{m.telefon}</a>}
              {m.telefon && m.email && <br />}
              {m.email && <a href={`mailto:${m.email}`}>{m.email}</a>}
            </p>
          </div>
          {m.email && <a className="knopf" href={anfrage}>Anfrage senden</a>}
        </div>
      </section>

      <p className="quelle">
        {[c.demo ? "Beispielwohnung mit erfundenen Daten." : "", c.videoQuelle ?? ""].filter(Boolean).join(" ")}
      </p>
    </div>
  );
}
