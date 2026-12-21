// Tabellen im Makler-Konto (Server): Projekte und Rundgänge.
import type { ProjektZeile, RundgangZeile } from "@/lib/portal/ansicht";
import { STAND_TEXT } from "@/lib/portal/typen";
import { datum } from "./api";

const pz = (teil: number, ganz: number) => (ganz ? `${Math.round((teil / ganz) * 100)} %` : "–");
export const zahl = (x: number) => x.toLocaleString("de-DE");
export { pz };

export function naechsterSchritt(p: Pick<ProjektZeile, "stand" | "video" | "raeume" | "titel">) {
  if (p.stand === "entwurf") {
    if (!p.titel) return "Angaben zum Objekt ergänzen";
    if (p.raeume === 0) return "Räume anlegen";
    if (!p.video) return "Video hochladen";
    return "Prüfen und einreichen";
  }
  if (p.stand === "eingereicht") return "Liegt bei uns, Sie können noch ändern";
  if (p.stand === "in_arbeit") return "Wir bauen den Rundgang";
  return "Online";
}

export function ProjektTabelle({ projekte }: { projekte: ProjektZeile[] }) {
  return (
    <div className="p-tabelle-rahmen">
      <table className="p-tabelle">
        <thead>
          <tr><th>Projekt</th><th className="p-zahl">Räume</th><th className="p-zahl">Fotos</th><th>Video</th><th>Datum</th><th>Stand</th><th>Nächster Schritt</th></tr>
        </thead>
        <tbody>
          {projekte.map((p) => (
            <tr key={p.id}>
              <td>
                <a className="p-zeilenknopf" href={p.stand === "online" && p.objektId ? `/de/konto/rundgaenge/${p.objektId}` : `/de/konto/${p.id}`}>{p.titel || "Neues Projekt ohne Titel"}</a>
                {p.ort && <span className="p-zelle-unter">{p.ort}</span>}
              </td>
              <td className="p-zahl">{p.raeume}</td>
              <td className="p-zahl">{p.fotos}</td>
              <td>{p.video ? "ja" : <span className="p-leise">fehlt</span>}</td>
              <td className="p-nowrap">{p.eingereicht ? `eingereicht ${datum(p.eingereicht)}` : `angelegt ${datum(p.erstellt)}`}</td>
              <td><span className="p-stand" data-stand={p.stand}>{STAND_TEXT[p.stand]}</span></td>
              <td className="p-leise">{naechsterSchritt(p)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function RundgangTabelle({ rundgaenge, kurz = false }: { rundgaenge: RundgangZeile[]; kurz?: boolean }) {
  return (
    <div className="p-tabelle-rahmen">
      <table className="p-tabelle">
        <thead>
          <tr>
            <th>Rundgang</th>
            <th className="p-zahl">Aufrufe</th>
            <th className="p-zahl">30 Tage</th>
            {!kurz && <th className="p-zahl">Bis zum Ende</th>}
            <th className="p-zahl">Klicks zu Ihnen</th>
            {!kurz && <th className="p-zahl">Handy</th>}
          </tr>
        </thead>
        <tbody>
          {rundgaenge.map((r) => (
            <tr key={r.id}>
              <td>
                <a className="p-zeilenknopf" href={`/de/konto/rundgaenge/${r.id}`}>{r.titel}</a>
                {r.ort && <span className="p-zelle-unter">{r.ort}</span>}
              </td>
              <td className="p-zahl">{r.a ? zahl(r.a.aufrufe) : "–"}</td>
              <td className="p-zahl">{r.a ? zahl(r.a.aufrufe30) : "–"}</td>
              {!kurz && <td className="p-zahl">{r.a ? pz(r.a.ende, r.a.aufrufe) : "–"}</td>}
              <td className="p-zahl">{r.a ? zahl(r.a.klicks) : "–"}</td>
              {!kurz && <td className="p-zahl">{r.a ? pz(r.a.handy, r.a.aufrufe) : "–"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
