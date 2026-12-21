"use client";
// Scroll-Rundgang: Fakten-Seite auf unscharfem Hintergrund, dann Raum für Raum mit Haltepunkten,
// am Ende wieder unscharf als Hintergrund für Lage, Termin und Kontakt.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  type Objekt, type FramesMeta, type Sprache, type Design, DESIGNS,
  t, bildUrl, haltUrl, pfad, flaeche, box, mitte, zahl, meter, qm,
} from "@/lib/objekt";
import { woerter } from "@/lib/i18n";
import Grundriss, { RaumPlan } from "./Grundriss";
import Karte from "./Karte";
import Termin from "./Termin";
import { Liste, Preiskopf, eckdaten, preise } from "./Fakten";

const VH_PRO_SEK = 55;      // Scrollhöhe pro Videosekunde (in vh)
const HALT_VH = 170;        // Scrollhöhe eines Haltepunkts (so lange stehen die Raum-Infos)
const UEBERGANG_VH = 70;    // Fakten-Seite -> scharfes Bild
const ENDE_VH = 70;         // letzter Raum -> unscharf
const FREIGABE = 0.35;      // Anteil geladener Bilder, ab dem man losscrollen darf

type Abschnitt =
  | { art: "intro"; oben: number; hoehe: number }
  | { art: "uebergang"; oben: number; hoehe: number }
  | { art: "gang"; oben: number; hoehe: number; raum: number; t0: number; t1: number; hinein: boolean }
  | { art: "halt"; oben: number; hoehe: number; raum: number }
  | { art: "endeUebergang"; oben: number; hoehe: number }
  | { art: "ende"; oben: number; hoehe: number };

interface Zustand { zeit: number; unscharf: number; raum: number; modus: "intro" | "tour" | "ende"; halt: boolean; haltFort: number; punkt: [number, number] | null; geschoss: string }

function waehleVariante(sizes: FramesMeta["sizes"], hochkant: boolean) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const W = window.innerWidth * dpr, H = window.innerHeight * dpr;
  const liste = Object.entries(sizes)
    .filter(([n]) => (hochkant ? true : n !== "hoch"))
    .map(([name, s]) => ({ name, ...s, skal: Math.max(W / s.w, H / s.h) }));
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
    return liste.sort((a, b) => a.bytes - b.bytes)[0].name;
  }
  const passend = liste.filter((v) => v.skal <= 1.2).sort((a, b) => a.bytes - b.bytes);
  if (passend.length) return passend[0].name;
  return liste.sort((a, b) => a.skal - b.skal)[0].name;
}

function zeichneCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, W: number, H: number, alpha = 1) {
  const s = Math.max(W / img.width, H / img.height);
  const w = img.width * s, h = img.height * s;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

export default function Rundgang({ objekt: o, frames, sprache }: { objekt: Objekt; frames: FramesMeta; sprache: Sprache }) {
  const w = woerter(sprache);
  const s = sprache;
  const n = o.raeume.length;
  const dauer = frames.count / frames.fps;

  const [design, setDesign] = useState<Design>(o.design);
  const [fortschritt, setFortschritt] = useState(0);
  const [frei, setFrei] = useState(false);
  const [hinweis, setHinweis] = useState(false);
  const [raum, setRaum] = useState(0);
  const [infoSichtbar, setInfoSichtbar] = useState(false);
  const festRef = useRef<HTMLDivElement>(null);
  const miniRef = useRef<HTMLButtonElement>(null);
  const [modus, setModus] = useState<Zustand["modus"]>("intro");
  const [geschoss, setGeschoss] = useState(o.raeume[0]?.geschoss ?? o.geschosse[0].id);
  const [detail, setDetail] = useState<number | null>(null);
  const [planOffen, setPlanOffen] = useState(false);
  const [planGeschoss, setPlanGeschoss] = useState(o.geschosse[0].id);
  const [faktenOffen, setFaktenOffen] = useState(false);
  const [vollbild, setVollbild] = useState<{ raum: number; foto: number } | null>(null);
  const [fehler, setFehler] = useState(false);

  const buehne = useRef<HTMLDivElement>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const weich = useRef<HTMLCanvasElement>(null);
  const nebel = useRef<HTMLDivElement>(null);
  const punkt = useRef<SVGGElement>(null);
  const linie = useRef<HTMLDivElement>(null);
  const bloecke = useRef<Map<string, HTMLElement>>(new Map());
  const freiRef = useRef(false);
  const overlayRef = useRef(false);
  const hinweisTimer = useRef<number>(0);

  const block = useCallback((key: string) => (el: HTMLElement | null) => {
    if (el) bloecke.current.set(key, el);
    else bloecke.current.delete(key);
  }, []);

  // Design per ?design= überschreiben (für die Vorschau in allen vier Designs)
  useEffect(() => {
    const d = new URLSearchParams(location.search).get("design") as Design | null;
    if (d && DESIGNS.includes(d)) setDesign(d);
  }, []);

  useEffect(() => {
    overlayRef.current = detail !== null || planOffen || faktenOffen || vollbild !== null;
    document.documentElement.classList.toggle("gesperrt", overlayRef.current);
  }, [detail, planOffen, faktenOffen, vollbild]);

  // Raum-Infos enden immer oberhalb von Raumname und Mini-Grundriss, damit sich nichts überdeckt
  useEffect(() => {
    const setze = () => {
      const b = buehne.current; if (!b) return;
      const tops = [festRef.current, miniRef.current].filter(Boolean).map((el) => el!.getBoundingClientRect().top);
      if (!tops.length) return;
      b.style.setProperty("--unten-frei", `${Math.round(window.innerHeight - Math.min(...tops) + 28)}px`);
    };
    setze();
    const ro = new ResizeObserver(setze);
    if (festRef.current) ro.observe(festRef.current);
    if (miniRef.current) ro.observe(miniRef.current);
    window.addEventListener("resize", setze);
    document.fonts?.ready.then(setze);
    return () => { ro.disconnect(); window.removeEventListener("resize", setze); };
  }, [raum, design, s]);

  const zeigeHinweis = useCallback(() => {
    setHinweis(true);
    window.clearTimeout(hinweisTimer.current);
    hinweisTimer.current = window.setTimeout(() => setHinweis(false), 2600);
  }, []);

  // ---------- Hauptschleife: Laden, Scroll-Zuordnung, Zeichnen ----------
  useEffect(() => {
    const canvas = leinwand.current!, ctx = canvas.getContext("2d")!;
    const wcanvas = weich.current!, wctx = wcanvas.getContext("2d")!;
    const abbruch = new AbortController();
    const urls: string[] = [];
    const hochkant = () => window.innerHeight > window.innerWidth * 1.05;
    const variante = waehleVariante(frames.sizes, hochkant());
    const haltVariante = variante === "hoch" ? "hoch" : "quer";
    const bilder: (HTMLImageElement | null)[] = new Array(frames.count).fill(null);
    const haltBilder: Record<string, HTMLImageElement> = {};
    const gesamt = frames.sizes[variante].bytes;
    let geladen = 0, anzahl = 0;
    let bedarf = true;   // neu zeichnen nötig
    let zuletzt = -1;    // zuletzt gezeichnete Zeit

    // --- Laden: erst die Standbilder der Haltepunkte, dann grob nach fein ---
    async function lade(url: string) {
      const r = await fetch(url, { signal: abbruch.signal });
      if (!r.ok) throw new Error(String(r.status));
      const blob = await r.blob();
      const u = URL.createObjectURL(blob);
      urls.push(u);
      const img = new Image();
      img.src = u;
      await img.decode();
      return { img, bytes: blob.size };
    }
    const reihenfolge: number[] = [];
    const gesehen = new Set<number>();
    for (const schritt of [16, 8, 4, 2, 1]) {
      for (let i = 0; i < frames.count; i += schritt) if (!gesehen.has(i)) { gesehen.add(i); reihenfolge.push(i); }
    }
    let naechster = 0;
    async function arbeiter() {
      while (naechster < reihenfolge.length && !abbruch.signal.aborted) {
        const i = reihenfolge[naechster++];
        try {
          const { img, bytes } = await lade(bildUrl(o.id, variante, i));
          bilder[i] = img;
          geladen += bytes;
          anzahl++;
        } catch (e) {
          if (abbruch.signal.aborted) return;
          console.warn("Bild fehlt", i, e);
        }
        const anteil = Math.min(1, geladen / gesamt);
        setFortschritt(Math.min(99, Math.round(anteil * 100)));
        if (!freiRef.current && anteil >= FREIGABE) {
          freiRef.current = true;
          setFrei(true);
          setHinweis(false);
        }
        bedarf = true;
      }
    }
    (async () => {
      const halt = frames.halt ?? {};
      await Promise.all(
        o.raeume.map(async (r) => {
          if (!halt[r.id]?.varianten.includes(haltVariante)) return;
          try {
            haltBilder[r.id] = (await lade(haltUrl(o.id, haltVariante, r.id))).img;
          } catch { /* Standbild optional */ }
        })
      );
      bedarf = true;
      await Promise.all(Array.from({ length: 6 }, arbeiter));
      if (abbruch.signal.aborted) return;
      if (anzahl === 0) setFehler(true);
      else {
        // fertig: Balken auf 100 % und ausblenden, auch wenn einzelne Bilder gefehlt haben
        setFortschritt(100);
        if (!freiRef.current) { freiRef.current = true; setFrei(true); setHinweis(false); }
      }
    })();

    // Haltezeit = Zeit des gewählten Standbilds, damit Bild und Standbild übereinstimmen
    const haltZeit = o.raeume.map((r) => (frames.halt?.[r.id] ? frames.halt[r.id].bild / frames.fps : r.halt));

    // --- Abschnitte aus dem DOM vermessen ---
    let abschnitte: Abschnitt[] = [];
    let maxFreiScroll = 0;
    function vermessen() {
      const y = (el?: HTMLElement) => (el ? el.getBoundingClientRect().top + window.scrollY : 0);
      const h = (el?: HTMLElement) => el?.offsetHeight ?? 0;
      const b = bloecke.current;
      const liste: Abschnitt[] = [];
      liste.push({ art: "intro", oben: y(b.get("intro")), hoehe: h(b.get("intro")) });
      liste.push({ art: "uebergang", oben: y(b.get("uebergang")), hoehe: h(b.get("uebergang")) });
      o.raeume.forEach((r, i) => {
        const naechsterVon = i + 1 < n ? o.raeume[i + 1].von : dauer;
        const rein = b.get(`rein-${i}`), halt = b.get(`halt-${i}`), raus = b.get(`raus-${i}`);
        liste.push({ art: "gang", oben: y(rein), hoehe: h(rein), raum: i, t0: r.von, t1: haltZeit[i], hinein: true });
        liste.push({ art: "halt", oben: y(halt), hoehe: h(halt), raum: i });
        liste.push({ art: "gang", oben: y(raus), hoehe: h(raus), raum: i, t0: haltZeit[i], t1: naechsterVon, hinein: false });
      });
      liste.push({ art: "endeUebergang", oben: y(b.get("endeUebergang")), hoehe: h(b.get("endeUebergang")) });
      liste.push({ art: "ende", oben: y(b.get("ende")), hoehe: h(b.get("ende")) });
      abschnitte = liste;
      maxFreiScroll = Math.max(0, liste[0].oben + liste[0].hoehe - window.innerHeight);

      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      const wb = 96;
      wcanvas.width = wb;
      wcanvas.height = Math.max(1, Math.round((wb * window.innerHeight) / window.innerWidth));
      zuletzt = -1;
      bedarf = true;
    }

    // --- Scrollposition -> Zustand ---
    const mitten = o.raeume.map((r) => mitte(r.form));
    function zustand(sy: number): Zustand {
      const vh = window.innerHeight;
      const erster = o.raeume[0];
      let z: Zustand = { zeit: erster?.von ?? 0, unscharf: 1, raum: 0, modus: "intro", halt: false, haltFort: 0, punkt: mitten[0] ?? null, geschoss: erster?.geschoss ?? "" };
      for (const a of abschnitte) {
        if (sy < a.oben || sy >= a.oben + Math.max(a.hoehe, 1)) continue;
        const f = a.hoehe > 0 ? (sy - a.oben) / a.hoehe : 0;
        switch (a.art) {
          case "intro": {
            const start = a.oben + a.hoehe - vh;
            const u = sy < start ? 1 : 1 - ((sy - start) / vh) * 0.25;
            z = { ...z, unscharf: Math.max(0.75, u) };
            break;
          }
          case "uebergang":
            z = { ...z, unscharf: Math.max(0, 0.75 * (1 - f / 0.8)), modus: f > 0.55 ? "tour" : "intro" };
            break;
          case "gang": {
            const r = o.raeume[a.raum];
            const zeit = a.t0 + (a.t1 - a.t0) * f;
            let p = mitten[a.raum];
            if (a.hinein && a.raum > 0 && o.raeume[a.raum - 1].geschoss === r.geschoss) {
              const q = mitten[a.raum - 1];
              p = [q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f];
            }
            z = { zeit, unscharf: 0, raum: a.raum, modus: "tour", halt: false, haltFort: 0, punkt: p, geschoss: r.geschoss };
            break;
          }
          case "halt": {
            const r = o.raeume[a.raum];
            z = { zeit: haltZeit[a.raum], unscharf: 0, raum: a.raum, modus: "tour", halt: true, haltFort: f, punkt: mitten[a.raum], geschoss: r.geschoss };
            break;
          }
          case "endeUebergang": {
            const r = o.raeume[n - 1];
            z = { zeit: dauer, unscharf: Math.min(1, f / 0.7), raum: n - 1, modus: f > 0.45 ? "ende" : "tour", halt: false, haltFort: 0, punkt: mitten[n - 1], geschoss: r.geschoss };
            break;
          }
          case "ende": {
            const r = o.raeume[n - 1];
            z = { zeit: dauer, unscharf: 1, raum: n - 1, modus: "ende", halt: false, haltFort: 0, punkt: mitten[n - 1], geschoss: r.geschoss };
            break;
          }
        }
        break;
      }
      if (sy >= (abschnitte.at(-1)?.oben ?? Infinity)) z = { ...z, zeit: dauer, unscharf: 1, modus: "ende" };
      return z;
    }

    // --- Zeichnen ---
    let ziel = zustand(window.scrollY);
    let zeit = ziel.zeit;
    let unscharf = ziel.unscharf;
    let letzterRaum = -1, letzterModus = "", letztesGeschoss = "", letzteSicht = false;
    let raf = 0;

    function naechstesBild(i: number) {
      if (bilder[i]) return i;
      for (let d = 1; d < 24; d++) {
        if (i - d >= 0 && bilder[i - d]) return i - d;
        if (i + d < frames.count && bilder[i + d]) return i + d;
      }
      return -1;
    }

    function zeichne() {
      raf = requestAnimationFrame(zeichne);
      const diff = ziel.zeit - zeit;
      const bewegt = Math.abs(diff) > 0.004;
      zeit = bewegt ? zeit + diff * 0.2 : ziel.zeit;
      const zielUnscharf = overlayRef.current ? 1 : ziel.unscharf;
      const ud = zielUnscharf - unscharf;
      unscharf = Math.abs(ud) > 0.004 ? unscharf + ud * 0.25 : zielUnscharf;
      // Zustand für die Oberfläche immer melden, auch wenn das Bild stillsteht (z. B. im Haltepunkt)
      if (ziel.raum !== letzterRaum) { letzterRaum = ziel.raum; setRaum(ziel.raum); }
      // Raum-Infos stehen fast den ganzen Haltepunkt über, kurz vor dem Weitergehen blenden sie aus
      const sicht = ziel.halt && ziel.haltFort > 0.03 && ziel.haltFort < 0.94;
      if (sicht !== letzteSicht) { letzteSicht = sicht; setInfoSichtbar(sicht); }
      if (ziel.modus !== letzterModus) { letzterModus = ziel.modus; setModus(ziel.modus); }
      if (ziel.geschoss !== letztesGeschoss) { letztesGeschoss = ziel.geschoss; setGeschoss(ziel.geschoss); }
      if (!bewegt && !bedarf && Math.abs(ud) <= 0.004 && zuletzt === zeit) return;
      bedarf = false;

      const W = canvas.width, H = canvas.height;
      const fpos = Math.min(frames.count - 1, Math.max(0, zeit * frames.fps));
      const raumDaten = o.raeume[ziel.raum];
      const amHalt = ziel.halt && !bewegt && raumDaten && haltBilder[raumDaten.id];

      if (amHalt) {
        ctx.clearRect(0, 0, W, H);
        zeichneCover(ctx, haltBilder[raumDaten.id], W, H);
      } else {
        const a = Math.floor(fpos), b = Math.min(frames.count - 1, a + 1), mix = fpos - a;
        const ia = naechstesBild(a);
        if (ia >= 0) {
          ctx.clearRect(0, 0, W, H);
          zeichneCover(ctx, bilder[ia]!, W, H);
          // Nur während der Bewegung weich überblenden, im Stand ein einzelnes scharfes Bild
          if (bewegt && bilder[b] && b !== ia && mix > 0.02) zeichneCover(ctx, bilder[b]!, W, H, mix);
        }
      }
      if (unscharf > 0.01) {
        wctx.drawImage(canvas, 0, 0, wcanvas.width, wcanvas.height);
      }
      weich.current!.style.opacity = String(unscharf);
      nebel.current!.style.opacity = String(unscharf);
      zuletzt = zeit;

      // Punkt im Grundriss
      if (punkt.current && ziel.punkt) punkt.current.setAttribute("transform", `translate(${ziel.punkt[0]} ${ziel.punkt[1]})`);
      // Fortschrittslinie
      if (linie.current) linie.current.style.setProperty("--fort", String(Math.min(1, zeit / dauer)));

    }

    // --- Sperre, solange der Rundgang lädt ---
    function sperrt(sy: number) {
      return !freiRef.current && sy >= maxFreiScroll - 2;
    }
    function onScroll() {
      if (!freiRef.current && window.scrollY > maxFreiScroll) {
        window.scrollTo(0, maxFreiScroll);
        zeigeHinweis();
      }
      ziel = zustand(window.scrollY);
    }
    function onWheel(e: WheelEvent) {
      if (overlayRef.current) return;
      if (e.deltaY > 0 && sperrt(window.scrollY)) { e.preventDefault(); zeigeHinweis(); }
    }
    let touchY = 0;
    function onTouchStart(e: TouchEvent) { touchY = e.touches[0].clientY; }
    function onTouchMove(e: TouchEvent) {
      if (overlayRef.current) return;
      const dy = touchY - e.touches[0].clientY;
      if (dy > 0 && sperrt(window.scrollY)) { e.preventDefault(); zeigeHinweis(); }
    }
    function onKey(e: KeyboardEvent) {
      if (overlayRef.current) return;
      if (["ArrowDown", "PageDown", "End", " "].includes(e.key) && sperrt(window.scrollY)) {
        const ziel = e.target as HTMLElement;
        if (ziel.closest("input, textarea, button, select")) return;
        e.preventDefault();
        zeigeHinweis();
      }
    }
    function onResize() {
      vermessen();
      ziel = zustand(window.scrollY);
    }

    vermessen();
    ziel = zustand(window.scrollY);
    zeit = ziel.zeit;
    unscharf = ziel.unscharf;
    raf = requestAnimationFrame(zeichne);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onKey);
    const ro = new ResizeObserver(onResize);
    bloecke.current.forEach((el) => ro.observe(el));
    document.fonts?.ready.then(onResize);

    return () => {
      abbruch.abort();
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [o, frames, n, dauer, zeigeHinweis]);

  // Esc schließt das oberste Overlay
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (vollbild) setVollbild(null);
      else if (detail !== null) setDetail(null);
      else if (planOffen) setPlanOffen(false);
      else if (faktenOffen) setFaktenOffen(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [vollbild, detail, planOffen, faktenOffen]);

  const springe = useCallback((i: number) => {
    const el = bloecke.current.get(`halt-${i}`);
    if (!el) return;
    setPlanOffen(false);
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + 2, behavior: "instant" as ScrollBehavior });
  }, []);

  const andereSprache: Sprache = s === "de" ? "en" : "de";
  const offen = detail !== null || planOffen || faktenOffen || vollbild !== null;
  const designQuery = design !== o.design ? `?design=${design}` : "";
  const r = o.raeume[raum];
  const rb = r ? box(r.form) : null;
  const stil = { ...(o.akzent ? { "--akzent": o.akzent } : {}) } as CSSProperties;
  const ort = [o.adresse.stadtteil, o.adresse.ort].filter(Boolean).join(", ");

  const raumZeile = (i: number) => {
    const x = o.raeume[i], b = box(x.form);
    return `${qm(flaeche(x.form), s)} · ${zahl(b.w, s, 2)} × ${zahl(b.h, s, 2)} m`;
  };

  return (
    <div className="rundgang" data-design={design} data-modus={modus} data-overlay={offen ? "" : undefined} style={stil}>
      {/* ---------- feste Bühne ---------- */}
      <div className="buehne" ref={buehne}>
        <canvas className="bild" ref={leinwand} aria-hidden="true" />
        <canvas className="bild-weich" ref={weich} aria-hidden="true" />
        <div className="nebel" ref={nebel} aria-hidden="true" />
        <div className="schatten-unten" aria-hidden="true" />

        <header className="kopf">
          <a className="marke" href={`/${s}`}>{o.makler.firma ?? o.makler.name}</a>
          <nav className="kopf-nav">
            <button type="button" onClick={() => setFaktenOffen(true)}>{w.eckdaten}</button>
            <button type="button" onClick={() => { setPlanGeschoss(geschoss); setPlanOffen(true); }}>{w.grundriss}</button>
            <a href={`/${andereSprache}/${o.id}${designQuery}`} lang={andereSprache}>{w.sprache}</a>
          </nav>
        </header>

        {r && (
          <div className="raum-fest" key={raum} ref={festRef} aria-live="polite">
            <p className="raum-nr">
              <span>{String(raum + 1).padStart(2, "0")}</span>
              <span className="raum-nr-von">/ {String(n).padStart(2, "0")}</span>
            </p>
            <h2>{t(r.name, s)}</h2>
            <p className="raum-mass">
              {qm(flaeche(r.form), s)}
              {rb && <span> · {zahl(rb.w, s, 2)} × {zahl(rb.h, s, 2)} m</span>}
            </p>
            <button type="button" className="raum-knopf" onClick={() => setDetail(raum)}>{w.details}</button>
          </div>
        )}

        <button type="button" className="mini" ref={miniRef} onClick={() => { setPlanGeschoss(geschoss); setPlanOffen(true); }} aria-label={w.ganzerGrundriss}>
          <Grundriss objekt={o} geschoss={geschoss} sprache={s} aktiv={r?.id} mitPunkt ref={punkt} />
          {o.geschosse.length > 1 && <span className="mini-geschoss">{t(o.geschosse.find((g) => g.id === geschoss)?.name, s)}</span>}
        </button>

        {r && (
          <aside className="halt-info" key={`info-${raum}`} data-sichtbar={infoSichtbar ? "" : undefined} aria-hidden={!infoSichtbar} aria-label={t(r.name, s)}>
            <p className="halt-satz">{t(r.satz, s)}</p>
            <ul className="merkmale">
              {r.merkmale.map((m, k) => <li key={k}>{t(m, s)}</li>)}
            </ul>
            {r.fotos[0] && (
              <button type="button" className="halt-foto" tabIndex={infoSichtbar ? 0 : -1} onClick={() => setDetail(raum)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pfad(o.id, r.fotos[0].datei)} alt={t(r.fotos[0].alt, s)} />
                <span>{r.fotos.length} {r.fotos.length === 1 ? w.foto : w.fotos} · {w.details}</span>
              </button>
            )}
          </aside>
        )}

        <div className="spur" ref={linie} aria-hidden="true">
          {o.raeume.map((x, i) => (
            <span key={x.id} className={i === raum ? "aktiv" : ""} style={{ left: `${(x.von / dauer) * 100}%` }} />
          ))}
        </div>

        <div className={`lade${frei ? " frei" : ""}${fortschritt >= 100 ? " fertig" : ""}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={fortschritt} aria-label={w.ladeRundgang}>
          <p className={`lade-text${hinweis ? " sichtbar" : ""}`}>{fehler ? "Fehler beim Laden" : w.ladeHinweis(fortschritt)}</p>
          <div className="lade-balken"><div style={{ transform: `scaleX(${fortschritt / 100})` }} /></div>
          {frei && !hinweis && modus === "intro" && <p className="lade-start">{w.scrollStart}</p>}
        </div>
      </div>

      {/* ---------- Fakten-Seite ---------- */}
      <section className="intro" ref={block("intro")}>
        <div className="intro-innen">
          {o.makler.logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="makler-logo" src={o.makler.logo} alt={o.makler.firma ?? o.makler.name} />
          )}
          {o.demo && <p className="demo">{w.demo}</p>}
          <p className="ort">{ort}</p>
          <h1>{t(o.titel, s)}</h1>
          <p className="kurz">{t(o.kurz, s)}</p>
          <div className="intro-zahlen">
            <Preiskopf o={o} s={s} />
            <Liste zeilen={eckdaten(o, s)} className="kennzahlen" />
          </div>
          <p className="beschreibung">{t(o.beschreibung, s)}</p>
          <nav className="intro-nav">
            <a href={`/${s}/${o.id}/expose${designQuery}`}>{w.expose}</a>
            <a href={`/${andereSprache}/${o.id}${designQuery}`} lang={andereSprache}>{w.sprache}</a>
            <a href={`/${s}`}>{w.alleObjekte}</a>
          </nav>
        </div>
      </section>
      <div className="abstand" ref={block("uebergang")} style={{ height: `${UEBERGANG_VH}svh` }} />

      {/* ---------- Räume ---------- */}
      {o.raeume.map((x, i) => {
        const nv = i + 1 < n ? o.raeume[i + 1].von : dauer;
        return (
          <div key={x.id} className="raum-abschnitt">
            <div className="abstand" ref={block(`rein-${i}`)} style={{ height: `${Math.max(0, x.halt - x.von) * VH_PRO_SEK}svh` }} />
            <div className="halt" ref={block(`halt-${i}`)} style={{ height: `${HALT_VH}svh` }} />
            <div className="abstand" ref={block(`raus-${i}`)} style={{ height: `${Math.max(0, nv - x.halt) * VH_PRO_SEK}svh` }} />
          </div>
        );
      })}
      <div className="abstand" ref={block("endeUebergang")} style={{ height: `${ENDE_VH}svh` }} />

      {/* ---------- Ende: Daten, Grundriss, Lage, Termin, Kontakt ---------- */}
      <section className="ende" ref={block("ende")}>
        <div className="ende-kopf">
          {o.demo && <p className="demo">{w.demo}</p>}
          <h2>{t(o.titel, s)}</h2>
          <p className="ort">{ort}</p>
        </div>

        <div className="ende-block ende-daten">
          <div>
            <h3>{w.eckdaten}</h3>
            <Liste zeilen={[...preise(o, s), ...eckdaten(o, s, true)]} />
          </div>
          <div>
            <h3>{w.beschreibung}</h3>
            <p>{t(o.beschreibung, s)}</p>
            <h3>{w.ausstattung}</h3>
            <ul className="ausstattung">{o.ausstattung.map((a, k) => <li key={k}>{t(a, s)}</li>)}</ul>
          </div>
        </div>

        <div className="ende-block ende-plaene">
          <h3>{w.grundriss}</h3>
          <div className="plaene">
            {o.geschosse.map((g) => (
              <figure key={g.id}>
                <Grundriss objekt={o} geschoss={g.id} sprache={s} beschriftung onRaum={springe} />
                <figcaption>{t(g.name, s)}</figcaption>
              </figure>
            ))}
          </div>
        </div>

        <div className="ende-block ende-lage">
          <h3>{w.lage}</h3>
          <Karte lat={o.lage.lat} lng={o.lage.lng} radius={o.lage.radius} label={`${w.lage}: ${ort}`} />
          <div>
            <p>{t(o.lage.text, s)}</p>
            <ul className="wege">
              {o.lage.wege.map((x, k) => (
                <li key={k}>
                  <span>{t(x.ziel, s)}</span>
                  <span className="zahl">{x.minuten} {w.min}</span>
                  <span className="leise">{w.wegeArt[x.art]}</span>
                </li>
              ))}
            </ul>
            <p className="leise klein">{w.lageUngefaehr}</p>
          </div>
        </div>

        <div className="ende-block ende-termin" id="termin">
          <h3>{w.termin}</h3>
          <p className="leise">{w.terminText}</p>
          <Termin objektId={o.id} sprache={s} />
        </div>

        <div className="ende-block ende-makler">
          <div>
            <h3>{w.makler}</h3>
            {o.makler.logo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="makler-logo" src={o.makler.logo} alt={o.makler.firma ?? o.makler.name} />
            )}
            <p className="makler-name">{o.makler.name}</p>
            {o.makler.firma && !o.makler.logo && <p className="leise">{o.makler.firma}</p>}
          </div>
          <div className="makler-wege">
            {o.makler.telefon && <a href={`tel:${o.makler.telefon.replace(/\s/g, "")}`}>{w.anrufen} <span>{o.makler.telefon}</span></a>}
            {o.makler.email && <a href={`mailto:${o.makler.email}?subject=${encodeURIComponent(t(o.titel, s))}`}>{w.schreiben} <span>{o.makler.email}</span></a>}
            <a href={`/${s}/${o.id}/expose${designQuery}`}>{w.expose}</a>
          </div>
        </div>

        <footer className="ende-fuss">
          {o.quellen && <p>{w.quellen}: {t(o.quellen, s)}</p>}
          <p><a href={`/${s}`}>{w.alleObjekte}</a></p>
        </footer>
      </section>

      {/* ---------- Overlays ---------- */}
      {detail !== null && (
        <div className="overlay detail" role="dialog" aria-modal="true" aria-label={t(o.raeume[detail].name, s)} onClick={(e) => e.target === e.currentTarget && setDetail(null)}>
          <article className="glas detail-innen">
            <header className="detail-kopf">
              <p className="raum-nr"><span>{String(detail + 1).padStart(2, "0")}</span><span className="raum-nr-von">/ {String(n).padStart(2, "0")}</span></p>
              <h2>{t(o.raeume[detail].name, s)}</h2>
              <button type="button" className="schliessen" onClick={() => setDetail(null)}>{w.schliessen}</button>
            </header>
            <div className="detail-raster">
              <RaumPlan form={o.raeume[detail].form} sprache={s} label={`${w.grundriss} ${t(o.raeume[detail].name, s)}`} />
              <div className="detail-text">
                <p className="halt-satz">{t(o.raeume[detail].satz, s)}</p>
                <Liste zeilen={[
                  [w.flaeche, qm(flaeche(o.raeume[detail].form), s, 2)],
                  [w.masse, `${zahl(box(o.raeume[detail].form).w, s, 2)} × ${zahl(box(o.raeume[detail].form).h, s, 2)} m`],
                  ...(o.raeume[detail].deckenhoehe ? [[w.deckenhoehe, meter(o.raeume[detail].deckenhoehe!, s)] as [string, string]] : []),
                  [w.geschoss, t(o.geschosse.find((g) => g.id === o.raeume[detail].geschoss)?.name, s)],
                ]} />
                <p>{t(o.raeume[detail].text, s)}</p>
                <ul className="merkmale">{o.raeume[detail].merkmale.map((m, k) => <li key={k}>{t(m, s)}</li>)}</ul>
              </div>
            </div>
            <div className="detail-fotos">
              {o.raeume[detail].fotos.map((f, k) => (
                <figure key={f.datei}>
                  <button type="button" onClick={() => setVollbild({ raum: detail, foto: k })} aria-label={t(f.alt, s)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={pfad(o.id, f.datei)} alt={t(f.alt, s)} loading="lazy" />
                  </button>
                  <figcaption>{t(f.alt, s)}{f.quelle && <span className="leise"> · {f.quelle}</span>}</figcaption>
                </figure>
              ))}
            </div>
            <nav className="detail-nav">
              {detail > 0 && <button type="button" onClick={() => setDetail(detail - 1)}>← {t(o.raeume[detail - 1].name, s)}</button>}
              {detail < n - 1 && <button type="button" onClick={() => setDetail(detail + 1)}>{t(o.raeume[detail + 1].name, s)} →</button>}
            </nav>
          </article>
        </div>
      )}

      {planOffen && (
        <div className="overlay plan" role="dialog" aria-modal="true" aria-label={w.grundriss} onClick={(e) => e.target === e.currentTarget && setPlanOffen(false)}>
          <div className="glas plan-innen">
            <header className="detail-kopf">
              <h2>{w.grundriss}</h2>
              <button type="button" className="schliessen" onClick={() => setPlanOffen(false)}>{w.schliessen}</button>
            </header>
            {o.geschosse.length > 1 && (
              <div className="geschosse" role="tablist">
                {o.geschosse.map((g) => (
                  <button key={g.id} type="button" role="tab" aria-selected={g.id === planGeschoss} onClick={() => setPlanGeschoss(g.id)}>{t(g.name, s)}</button>
                ))}
              </div>
            )}
            <Grundriss objekt={o} geschoss={planGeschoss} sprache={s} beschriftung aktiv={r?.id} onRaum={springe} className="plan-gross" />
            <ol className="plan-liste">
              {o.raeume.map((x, i) => x.geschoss === planGeschoss && (
                <li key={x.id}>
                  <button type="button" onClick={() => springe(i)} aria-current={i === raum}>
                    <span className="zahl">{String(i + 1).padStart(2, "0")}</span>
                    <span>{t(x.name, s)}</span>
                    <span className="leise zahl">{raumZeile(i)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}

      {faktenOffen && (
        <div className="overlay fakten" role="dialog" aria-modal="true" aria-label={w.eckdaten} onClick={(e) => e.target === e.currentTarget && setFaktenOffen(false)}>
          <div className="glas fakten-innen">
            <header className="detail-kopf">
              <h2>{w.eckdaten}</h2>
              <button type="button" className="schliessen" onClick={() => setFaktenOffen(false)}>{w.schliessen}</button>
            </header>
            <Preiskopf o={o} s={s} />
            <Liste zeilen={[...preise(o, s).slice(1), ...eckdaten(o, s, true)]} />
            <a className="haupt" href="#termin" onClick={() => setFaktenOffen(false)}>{w.termin}</a>
          </div>
        </div>
      )}

      {vollbild && (
        <div className="overlay vollbild" role="dialog" aria-modal="true" onClick={() => setVollbild(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={pfad(o.id, o.raeume[vollbild.raum].fotos[vollbild.foto].datei)} alt={t(o.raeume[vollbild.raum].fotos[vollbild.foto].alt, s)} />
          <button type="button" className="schliessen" onClick={() => setVollbild(null)}>{w.schliessen}</button>
        </div>
      )}
    </div>
  );
}
