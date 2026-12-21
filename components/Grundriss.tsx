"use client";
// Grundriss eines Geschosses als SVG, gezeichnet aus den Raumumrissen (Meter).
import { forwardRef } from "react";
import { type Objekt, type Sprache, type Punkt, t, geschossBox, mitte, flaeche, zahl } from "@/lib/objekt";

interface Props {
  objekt: Objekt;
  geschoss: string;
  sprache: Sprache;
  aktiv?: string;
  beschriftung?: boolean;
  onRaum?: (index: number) => void;
  className?: string;
  /** Platz für den mitlaufenden Punkt (wird per ref bewegt). */
  mitPunkt?: boolean;
}

const pfadVon = (form: Punkt[]) => "M" + form.map((p) => p.join(" ")).join("L") + "Z";

const Grundriss = forwardRef<SVGGElement, Props>(function Grundriss(
  { objekt, geschoss, sprache, aktiv, beschriftung, onRaum, className, mitPunkt },
  punktRef
) {
  const b = geschossBox(objekt, geschoss);
  const rand = beschriftung ? 0.8 : 0.35;
  const vb = [b.x - rand, b.y - rand, b.w + rand * 2, b.h + rand * 2].map((n) => +n.toFixed(2)).join(" ");
  const neben = (objekt.nebenraeume ?? []).filter((r) => r.geschoss === geschoss);
  const raeume = objekt.raeume.map((r, i) => ({ r, i })).filter(({ r }) => r.geschoss === geschoss);
  const schrift = Math.max(0.32, Math.min(b.w, b.h) / 22);

  return (
    <svg className={`grundriss ${className ?? ""}`} viewBox={vb} role="img" aria-label={t(objekt.geschosse.find((g) => g.id === geschoss)?.name, sprache)}>
      {neben.map((n, k) => (
        <g key={"n" + k} className="gr-neben">
          <path d={pfadVon(n.form)} />
          {beschriftung && (
            <text x={mitte(n.form)[0]} y={mitte(n.form)[1]} fontSize={schrift * 0.85} textAnchor="middle" dominantBaseline="middle">
              {t(n.name, sprache)}
            </text>
          )}
        </g>
      ))}
      {raeume.map(({ r, i }) => {
        const [cx, cy] = mitte(r.form);
        return (
          <g
            key={r.id}
            className={`gr-raum${r.id === aktiv ? " aktiv" : ""}${onRaum ? " klickbar" : ""}`}
            onClick={onRaum ? () => onRaum(i) : undefined}
            role={onRaum ? "button" : undefined}
            tabIndex={onRaum ? 0 : undefined}
            onKeyDown={onRaum ? (e) => (e.key === "Enter" || e.key === " ") && onRaum(i) : undefined}
            aria-label={onRaum ? t(r.name, sprache) : undefined}
          >
            <path d={pfadVon(r.form)} />
            {beschriftung && (
              <>
                <text x={cx} y={cy - schrift * 0.35} fontSize={schrift} textAnchor="middle" className="gr-name">
                  {t(r.name, sprache)}
                </text>
                <text x={cx} y={cy + schrift * 0.95} fontSize={schrift * 0.8} textAnchor="middle" className="gr-qm">
                  {zahl(flaeche(r.form), sprache, 1)} m²
                </text>
              </>
            )}
          </g>
        );
      })}
      {mitPunkt && (
        <g ref={punktRef} className="gr-punkt">
          <circle r={Math.max(b.w, b.h) / 16} className="gr-hof" />
          <circle r={Math.max(b.w, b.h) / 45} />
        </g>
      )}
    </svg>
  );
});

export default Grundriss;

// ---------- Bemaßter Plan eines einzelnen Raums ----------

function innen(form: Punkt[], [px, py]: Punkt) {
  let drin = false;
  for (let i = 0, j = form.length - 1; i < form.length; j = i++) {
    const [xi, yi] = form[i];
    const [xj, yj] = form[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}

export function RaumPlan({ form, sprache, label }: { form: Punkt[]; sprache: Sprache; label: string }) {
  const xs = form.map((p) => p[0]);
  const ys = form.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const gross = Math.max(w, h);
  const abstand = gross * 0.09;
  const schrift = gross * 0.045;
  const rand = abstand + schrift * 2.6;
  const vb = [x0 - rand, y0 - rand, w + rand * 2, h + rand * 2].map((n) => +n.toFixed(3)).join(" ");

  const kanten = form.map((p, i) => {
    const q = form[(i + 1) % form.length];
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const len = Math.hypot(dx, dy);
    let nx = dy / len, ny = -dx / len;
    const m: Punkt = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (innen(form, [m[0] + nx * 0.01, m[1] + ny * 0.01])) {
      nx = -nx;
      ny = -ny;
    }
    const a: Punkt = [p[0] + nx * abstand, p[1] + ny * abstand];
    const e: Punkt = [q[0] + nx * abstand, q[1] + ny * abstand];
    let winkel = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (winkel > 90 || winkel <= -90) winkel += 180;
    const tx = m[0] + nx * (abstand + schrift * 0.9);
    const ty = m[1] + ny * (abstand + schrift * 0.9);
    const tick = schrift * 0.45;
    return { p, q, a, e, len, winkel, tx, ty, tick, nx, ny };
  });

  return (
    <svg className="raumplan" viewBox={vb} role="img" aria-label={label}>
      <path className="rp-flaeche" d={pfadVon(form)} />
      {kanten.map((k, i) => (
        <g key={i} className="rp-mass">
          <line x1={k.p[0] + k.nx * abstand * 0.2} y1={k.p[1] + k.ny * abstand * 0.2} x2={k.a[0] + k.nx * abstand * 0.25} y2={k.a[1] + k.ny * abstand * 0.25} />
          <line x1={k.q[0] + k.nx * abstand * 0.2} y1={k.q[1] + k.ny * abstand * 0.2} x2={k.e[0] + k.nx * abstand * 0.25} y2={k.e[1] + k.ny * abstand * 0.25} />
          <line x1={k.a[0]} y1={k.a[1]} x2={k.e[0]} y2={k.e[1]} />
          <line className="rp-tick" x1={k.a[0] - k.tick} y1={k.a[1] + k.tick} x2={k.a[0] + k.tick} y2={k.a[1] - k.tick} />
          <line className="rp-tick" x1={k.e[0] - k.tick} y1={k.e[1] + k.tick} x2={k.e[0] + k.tick} y2={k.e[1] - k.tick} />
          <text x={k.tx} y={k.ty} fontSize={schrift} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${k.winkel.toFixed(2)} ${k.tx} ${k.ty})`}>
            {zahl(k.len, sprache, 2)}
          </text>
        </g>
      ))}
      <path className="rp-wand" d={pfadVon(form)} />
      <text className="rp-qm" x={mitte(form)[0]} y={mitte(form)[1]} fontSize={schrift * 1.5} textAnchor="middle" dominantBaseline="middle">
        {zahl(flaeche(form), sprache, 2)} m²
      </text>
    </svg>
  );
}
