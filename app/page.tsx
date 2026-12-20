import Link from "next/link";
import { alleWohnungen, bildUrl } from "@/lib/wohnungen";

export default async function Uebersicht() {
  const wohnungen = await alleWohnungen();
  return (
    <main className="uebersicht">
      <header className="ue-kopf">
        <h1 className="serif">Wohnungstouren</h1>
        <p>Jede Wohnung als Rundgang: scrollen, und das Video läuft durch die Räume.</p>
      </header>
      <ul className="ue-liste">
        {wohnungen.map(({ slug, config: c, frames: f }) => {
          const v = f.sizes["1920"] ? "1920" : Object.keys(f.sizes)[0];
          return (
          <li key={slug}>
            <Link href={`/${slug}`} className="ue-karte" style={{ ["--akzent" as string]: c.akzent }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bildUrl(slug, v, Math.min(f.count, c.titelbild ?? Math.ceil(f.count * 0.3)))}
                alt=""
                width={f.sizes[v]?.w}
                height={f.sizes[v]?.h}
              />
              <div>
                {c.demo && <p className="demo">Beispielwohnung · alle Angaben frei erfunden</p>}
                <h2 className="serif">{c.titel}</h2>
                <p className="adresse">{c.adresse}</p>
                {c.kurz && <p className="ue-kurz">{c.kurz}</p>}
                <p className="ue-zahlen">
                  <span className="preis-klein">{c.preis}</span>
                  <span>{c.flaeche} m² · {c.zimmer} Zimmer · {c.raeume.length} Räume im Rundgang</span>
                </p>
              </div>
            </Link>
          </li>
          );
        })}
      </ul>
      {wohnungen.length === 0 && <p>Noch keine Wohnung angelegt.</p>}
    </main>
  );
}
