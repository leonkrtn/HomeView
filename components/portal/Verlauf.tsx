"use client";
// Aufrufe je Tag als Säulen, die letzten 30 Tage. Eine Reihe, daher ohne Legende; der Wert
// steht im Hinweis beim Darüberfahren oder Fokussieren und in der Tabellenansicht.
import { useEffect, useRef, useState } from "react";

const tagText = (iso: string, lang = false) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("de-DE", lang ? { weekday: "short", day: "numeric", month: "long" } : { day: "numeric", month: "numeric" });

/** Saubere Teilung der y-Achse: 1, 2 oder 5 mal Zehnerpotenz. */
function teilung(max: number) {
  if (max <= 4) return { schritt: 1, oben: Math.max(1, max) };
  const roh = max / 4;
  const p = 10 ** Math.floor(Math.log10(roh));
  const schritt = [1, 2, 5, 10].map((f) => f * p).find((s) => s >= roh)!;
  return { schritt, oben: Math.ceil(max / schritt) * schritt };
}

export default function Verlauf({ tage }: { tage: { tag: string; aufrufe: number }[] }) {
  const [tabelle, setTabelle] = useState(false);
  const [aktiv, setAktiv] = useState<number | null>(null);
  // Echte Breite messen, damit die Schrift der Achsen nicht mitschrumpft
  const flaeche = useRef<HTMLDivElement>(null);
  const [B, setB] = useState(720);
  useEffect(() => {
    const el = flaeche.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setB(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [tabelle]);
  const max = Math.max(0, ...tage.map((t) => t.aufrufe));
  const { schritt, oben } = teilung(max);
  const H = B < 500 ? 170 : 200, links = 36, unten = 24, obenRand = 8;
  const breite = (B - links) / tage.length;
  const saeule = Math.min(24, breite - 2);
  const y = (v: number) => obenRand + (H - obenRand - unten) * (1 - v / oben);
  const ticks = Array.from({ length: Math.round(oben / schritt) + 1 }, (_, i) => i * schritt);
  const summe = tage.reduce((n, t) => n + t.aufrufe, 0);

  return (
    <figure className="p-verlauf">
      <figcaption>
        <span>Aufrufe je Tag, letzte 30 Tage</span>
        <button type="button" className="p-textknopf" onClick={() => setTabelle((x) => !x)}>
          {tabelle ? "Als Diagramm" : "Als Tabelle"}
        </button>
      </figcaption>
      {tabelle ? (
        <table className="p-tabelle p-eng">
          <thead><tr><th>Tag</th><th className="p-zahl">Aufrufe</th></tr></thead>
          <tbody>
            {[...tage].reverse().map((t) => <tr key={t.tag}><td>{tagText(t.tag, true)}</td><td className="p-zahl">{t.aufrufe}</td></tr>)}
          </tbody>
        </table>
      ) : (
        <div className="p-verlauf-flaeche" ref={flaeche}>
          <svg viewBox={`0 0 ${B} ${H}`} role="img" aria-label={`Aufrufe je Tag, zusammen ${summe} in 30 Tagen`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={links} x2={B} y1={y(t)} y2={y(t)} className="p-verlauf-linie" />
                <text x={links - 8} y={y(t)} dy="0.32em" textAnchor="end" className="p-verlauf-achse">{t.toLocaleString("de-DE")}</text>
              </g>
            ))}
            {tage.map((t, i) => {
              const x = links + i * breite + (breite - saeule) / 2;
              const h = y(0) - y(t.aufrufe);
              const r = Math.min(4, h, saeule / 2);
              return (
                <g
                  key={t.tag}
                  tabIndex={0}
                  role="img"
                  aria-label={`${tagText(t.tag, true)}: ${t.aufrufe} Aufrufe`}
                  onPointerEnter={() => setAktiv(i)}
                  onPointerLeave={() => setAktiv(null)}
                  onFocus={() => setAktiv(i)}
                  onBlur={() => setAktiv(null)}
                  className="p-verlauf-tag"
                  data-aktiv={aktiv === i || undefined}
                >
                  <rect x={links + i * breite} y={obenRand} width={breite} height={H - obenRand - unten} fill="transparent" />
                  {h > 0 && (
                    <path
                      className="p-verlauf-saeule"
                      d={`M${x},${y(0)} V${y(t.aufrufe) + r} Q${x},${y(t.aufrufe)} ${x + r},${y(t.aufrufe)} H${x + saeule - r} Q${x + saeule},${y(t.aufrufe)} ${x + saeule},${y(t.aufrufe) + r} V${y(0)} Z`}
                    />
                  )}
                  {(tage.length - 1 - i) % (B < 500 ? 14 : 7) === 0 && (
                    <text x={links + i * breite + breite / 2} y={H - 6} textAnchor="middle" className="p-verlauf-achse">{tagText(t.tag)}</text>
                  )}
                </g>
              );
            })}
            <line x1={links} x2={B} y1={y(0)} y2={y(0)} className="p-verlauf-grund" />
          </svg>
          {aktiv !== null && (
            <div
              className="p-verlauf-wert"
              data-seite={aktiv > tage.length * 0.75 ? "rechts" : aktiv < tage.length * 0.25 ? "links" : undefined}
              role="status"
              style={{ left: `${((links + aktiv * breite + breite / 2) / B) * 100}%`, top: `${(y(tage[aktiv].aufrufe) / H) * 100}%` }}
            >
              <strong>{tage[aktiv].aufrufe}</strong> <span>{tagText(tage[aktiv].tag, true)}</span>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}
