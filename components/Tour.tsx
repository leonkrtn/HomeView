"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FramesMeta, WohnungConfig } from "@/lib/typen";
import { bildUrl, zahl } from "@/lib/typen";
import Expose from "./Expose";

type Props = { slug: string; config: WohnungConfig; frames: FramesMeta };

const mb = (n: number) => (n / 1048576).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " MB";

/** Grob nach fein: jedes 16., 8., 4., 2. und dann jedes Bild */
function ladeReihenfolge(n: number) {
  const gesehen = new Uint8Array(n);
  const out: number[] = [];
  for (const schritt of [16, 8, 4, 2, 1])
    for (let i = 0; i < n; i += schritt) if (!gesehen[i]) { gesehen[i] = 1; out.push(i); }
  if (!gesehen[n - 1]) out.push(n - 1);
  return out;
}

export default function Tour({ slug, config: cfg, frames: meta }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackRef = useRef<HTMLElement>(null);
  const balkenRef = useRef<HTMLElement>(null);
  const nachBalkenRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const punktRef = useRef<SVGCircleElement>(null);
  const haloRef = useRef<SVGCircleElement>(null);
  const segRefs = useRef<(HTMLElement | null)[]>([]);

  const [raumIdx, setRaumIdx] = useState(0);
  const [phase, setPhase] = useState<"laden" | "nachladen" | "fertig">("laden");
  const [gescrollt, setGescrollt] = useState(false);
  const [fehler, setFehler] = useState("");
  const [panel, setPanel] = useState(false);

  // Exposé-Panel: Esc schließt, Seite darunter scrollt nicht mit
  useEffect(() => {
    if (!panel) return;
    const zu = (e: KeyboardEvent) => e.key === "Escape" && setPanel(false);
    addEventListener("keydown", zu);
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", zu);
      document.documentElement.style.overflow = "";
    };
  }, [panel]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const track = trackRef.current!;
    const ctx = canvas.getContext("2d")!;
    const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const abbruch = new AbortController();
    const bilder: (HTMLImageElement | undefined)[] = new Array(meta.count);
    const urls: string[] = [];

    // Bildvariante passend zum Gerät: die kleinste, die den Bildschirm ohne
    // nennenswertes Hochskalieren füllt; sonst die mit dem geringsten Hochskalieren
    const dpr = Math.min(devicePixelRatio || 1, 3);
    const W = canvas.clientWidth * dpr, H = canvas.clientHeight * dpr;
    const sparen = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const varianten = Object.entries(meta.sizes).map(([name, v]) => ({
      name, bytes: v.bytes, skal: Math.max(W / v.w, H / v.h),
    }));
    const reicht = varianten.filter((v) => v.skal <= 1.2).sort((a, b) => a.bytes - b.bytes);
    const groesse = (
      sparen ? [...varianten].sort((a, b) => a.bytes - b.bytes)[0]
        : reicht[0] ?? [...varianten].sort((a, b) => a.skal - b.skal)[0]
    ).name;
    const gesamtBytes = meta.sizes[groesse]?.bytes || 1;

    let geladen = 0, bytes = 0, bereit = false;
    let aktuell = 0, ziel = 0, gezeichnet = -1, raum = -1, raf = 0;

    const canvasGroesse = () => {
      const dpr = Math.min(devicePixelRatio || 1, 3); // Retina
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      gezeichnet = -1;
    };

    const naechstesBild = (i: number) => {
      for (let d = 0; d < meta.count; d++) {
        if (bilder[i - d]) return bilder[i - d];
        if (bilder[i + d]) return bilder[i + d];
      }
    };

    const male = (img: HTMLImageElement, alpha: number) => {
      const W = canvas.width, H = canvas.height;
      const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const sw = W / s, sh = H / s;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, W, H);
    };

    // Bild floor(f) zeichnen, das nächste anteilig überblenden
    const zeichne = (f: number) => {
      const i = Math.floor(f), u = f - i;
      const a = naechstesBild(i);
      if (!a) return;
      male(a, 1);
      const b = u > 0.02 ? bilder[i + 1] : undefined;
      if (b && b !== a) male(b, u);
      ctx.globalAlpha = 1;
    };

    const fortschritt = () => {
      const p = Math.min(1, bytes / gesamtBytes);
      const breite = (p * 100).toFixed(1) + "%";
      if (balkenRef.current) balkenRef.current.style.width = breite;
      if (nachBalkenRef.current) nachBalkenRef.current.style.width = breite;
      if (textRef.current)
        textRef.current.textContent = `${Math.round(p * 100)} % · ${mb(bytes)} von ${mb(gesamtBytes)} · ${geladen} von ${meta.count} Bildern`;
      // Start, sobald jedes vierte Bild da ist; der Rest lädt sichtbar nach
      if (!bereit && geladen >= Math.ceil(meta.count / 4)) { bereit = true; setPhase("nachladen"); }
      if (geladen === meta.count) setPhase("fertig");
      gezeichnet = -1;
    };

    const ladeBild = async (i: number) => {
      const r = await fetch(bildUrl(slug, groesse, i + 1), { signal: abbruch.signal });
      if (!r.ok) throw new Error(r.url);
      const blob = await r.blob();
      const img = new Image();
      img.src = URL.createObjectURL(blob);
      urls.push(img.src);
      await img.decode();
      bilder[i] = img;
      geladen++;
      bytes += blob.size;
      fortschritt();
    };

    const ladeAlle = async () => {
      const liste = ladeReihenfolge(meta.count);
      let pos = 0, fehlgeschlagen = 0;
      const arbeiter = async () => {
        while (pos < liste.length && !abbruch.signal.aborted) {
          const i = liste[pos++];
          try { await ladeBild(i); } catch { if (!abbruch.signal.aborted) fehlgeschlagen++; }
        }
      };
      await Promise.all(Array.from({ length: 6 }, arbeiter));
      if (abbruch.signal.aborted) return;
      if (fehlgeschlagen) setFehler(`${fehlgeschlagen} Bilder konnten nicht geladen werden.`);
      if (!bereit) { bereit = true; setPhase(geladen ? "fertig" : "laden"); }
    };

    const raumBei = (t: number) => {
      const r = cfg.raeume;
      for (let i = 0; i < r.length; i++) if (t < r[i].bis) return i;
      return r.length - 1;
    };

    const punktBei = (t: number, i: number): [number, number] | null => {
      const r = cfg.raeume[i], w = r.weg ?? [];
      if (!w.length) return null;
      if (w.length === 1) return w[0];
      const f = Math.min(1, Math.max(0, (t - r.von) / (r.bis - r.von))) * (w.length - 1);
      const k = Math.min(w.length - 2, Math.floor(f)), u = f - k;
      return [w[k][0] + (w[k + 1][0] - w[k][0]) * u, w[k][1] + (w[k + 1][1] - w[k][1]) * u];
    };

    const scrollZiel = () => {
      const weg = track.offsetHeight - innerHeight;
      const p = Math.min(1, Math.max(0, (scrollY - track.offsetTop) / weg));
      ziel = p * (meta.count - 1);
      setGescrollt(p > 0.01);
    };

    const schleife = () => {
      aktuell += (ziel - aktuell) * (ruhig ? 1 : 0.2);
      const ruht = Math.abs(ziel - aktuell) < 0.01;
      if (ruht) aktuell = ziel;
      // Überblenden nur in Bewegung; im Stillstand ein einzelnes, scharfes Bild
      const f = ruht ? Math.round(aktuell) : Math.round(aktuell * 50) / 50;
      if (f !== gezeichnet) { zeichne(f); gezeichnet = f; }
      const t = aktuell / meta.fps;
      const i = raumBei(t);
      if (i !== raum) { raum = i; setRaumIdx(i); }
      cfg.raeume.forEach((r, j) => {
        const el = segRefs.current[j];
        if (el) el.style.transform = `scaleX(${Math.min(1, Math.max(0, (t - r.von) / (r.bis - r.von)))})`;
      });
      const p = punktBei(t, i);
      if (p) for (const el of [punktRef.current, haloRef.current]) {
        el?.setAttribute("cx", p[0].toFixed(1));
        el?.setAttribute("cy", p[1].toFixed(1));
      }
      raf = requestAnimationFrame(schleife);
    };

    canvasGroesse();
    scrollZiel();
    aktuell = ziel;
    addEventListener("scroll", scrollZiel, { passive: true });
    const beobachter = new ResizeObserver(() => { canvasGroesse(); scrollZiel(); });
    beobachter.observe(canvas);
    raf = requestAnimationFrame(schleife);
    ladeAlle();

    return () => {
      abbruch.abort();
      cancelAnimationFrame(raf);
      removeEventListener("scroll", scrollZiel);
      beobachter.disconnect();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [slug, cfg, meta]);

  const raum = cfg.raeume[raumIdx];
  const g = cfg.grundriss;
  const trackHoehe = `${(meta.count / meta.fps) * (cfg.vhProSekunde ?? 70) + 100}vh`;

  // Zum Anfang eines Raums scrollen
  const springe = (j: number) => {
    const track = trackRef.current;
    if (!track) return;
    const bild = (cfg.raeume[j].von + 0.05) * meta.fps;
    const p = Math.min(1, bild / (meta.count - 1));
    scrollTo({ top: track.offsetTop + p * (track.offsetHeight - innerHeight), behavior: "smooth" });
  };

  return (
    <div style={cfg.akzent ? ({ ["--akzent" as string]: cfg.akzent }) : undefined}>
      <div id="laden" className={phase === "laden" ? "" : "weg"} role="status" aria-live="polite">
        <p className="serif" id="ladeTitel">{cfg.titel}</p>
        <div className="balken"><i ref={balkenRef} /></div>
        <p id="ladeText" ref={textRef}>{fehler || "Bilder werden geladen …"}</p>
      </div>

      <section id="tour" ref={trackRef} style={{ height: trackHoehe }}>
        <div id="buehne">
          <canvas ref={canvasRef} aria-label="Video-Rundgang durch die Wohnung" />

          <header className="oben">
            <div className="oben-zeile">
              <Link href="/" className="zurueck">Alle Wohnungen</Link>
              {cfg.demo && <span className="demo-tag">Beispieldaten</span>}
              <button type="button" className="info-knopf" onClick={() => setPanel(true)}>Exposé</button>
            </div>
            <h1 className="serif">{cfg.titel}</h1>
            <p className="fakten">
              <b>{cfg.preis}</b>
              <span>{zahl(cfg.flaeche)} m²</span>
              <span>{cfg.zimmer} Zimmer</span>
              <span>{cfg.etage}</span>
            </p>
            <p className="ort">{cfg.adresse}</p>
          </header>

          <div className="unten">
            {raum && (
              <div className="raum-info" key={raumIdx} aria-live="polite">
                <p className="raum-zaehler">Raum {raumIdx + 1} von {cfg.raeume.length}</p>
                <p className="serif raum-name">{raum.name}</p>
                <p className="raum-text">
                  <b>{zahl(raum.qm)} m²</b>{raum.info ? ` · ${raum.info}` : ""}
                </p>
                {raum.merkmale?.length ? (
                  <ul className="raum-tags">{raum.merkmale.map((m) => <li key={m}>{m}</li>)}</ul>
                ) : null}
              </div>
            )}

            <figure className="plan">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/wohnungen/${slug}/${g.datei}`} alt="Grundriss" />
              <svg viewBox={g.viewBox.join(" ")} aria-hidden="true">
                {raum?.flaeche && (
                  <rect id="planRaum" rx={2} x={raum.flaeche[0]} y={raum.flaeche[1]}
                    width={raum.flaeche[2]} height={raum.flaeche[3]} />
                )}
                <circle id="planPunktHalo" ref={haloRef} r={12} />
                <circle id="planPunkt" ref={punktRef} r={6} />
              </svg>
            </figure>

            <nav className="segmente" aria-label="Räume">
              {cfg.raeume.map((r, j) => (
                <button
                  type="button"
                  key={r.name}
                  style={{ flexGrow: r.bis - r.von }}
                  className={j === raumIdx ? "an" : ""}
                  onClick={() => springe(j)}
                  aria-label={`Zu ${r.name} springen`}
                >
                  <span><i ref={(el) => { segRefs.current[j] = el; }} /></span>
                </button>
              ))}
            </nav>
          </div>

          <p id="hinweis" className={gescrollt ? "weg" : ""}>Scrollen, um durch die Wohnung zu gehen</p>
          {phase === "nachladen" && <div id="nachladen"><i ref={nachBalkenRef} /></div>}
        </div>
      </section>

      <section id="kontakt">
        <Expose slug={slug} config={cfg} />
      </section>

      {panel && (
        <div className="panel-hg" onClick={() => setPanel(false)}>
          <aside className="panel" role="dialog" aria-modal="true" aria-label="Exposé" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="panel-zu" onClick={() => setPanel(false)} autoFocus>Schließen</button>
            <Expose slug={slug} config={cfg} />
          </aside>
        </div>
      )}
    </div>
  );
}
