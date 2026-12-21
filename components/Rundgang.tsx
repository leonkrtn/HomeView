"use client";
// Scroll-Rundgang: Startseite des Objekts auf weißem Grund, dann blendet das Video ein und zeigt
// Raum für Raum mit Haltepunkten. Nach dem letzten Raum wird das Bild unscharf, darüber stehen
// Logo und Website des Maklers.
//
// Zwei Darstellungen (objekt.json "darstellung", zum Ausprobieren ?darstellung=film):
// - karte (Standard): Im Haltepunkt scrollt eine weiße Infokarte durchs Bild.
// - film: Beim Betreten steigt der Raumname groß über dem laufenden Video auf, dann hält das
//   Video an, fährt langsam heran, und Text und Fotos scrollen direkt über das Bild. Mehr zum
//   Raum in einer Lightbox, von dort zur Gesamtansicht des Objekts.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { type Objekt, type Darstellung, type FramesMeta, type Sprache, t, bildUrl, haltUrl, pfad, flaeche, box, zahl, meter, qm } from "@/lib/objekt";
import { woerter } from "@/lib/i18n";
import { RaumPlan } from "./Grundriss";
import { Liste } from "./Fakten";
import Einstieg from "./Einstieg";
import Termin from "./Termin";

// Scrollhöhe pro Videosekunde (in vh). Im Film ruhiger, wie langsames Gehen.
const VH_PRO_SEK: Record<Darstellung, number> = { karte: 55, film: 80 };
// Ein Haltepunkt ist genau so lang, wie Text und Fotos des Raums brauchen, um einmal durchs Bild
// zu scrollen (.halt in globals.css). Ohne Inhalt kein Anhalten: Stillstand ohne etwas, das sich
// bewegt, fühlt sich an wie ein hängender Rundgang.
const ZOOM = 0.07;          // so weit fährt das stehende Bild im Haltepunkt heran
const DUNKEL = 0.5;         // so dunkel wird das Bild, solange Text darüber steht
const UEBERGANG_VH = 45;    // nach der Startseite steht das erste Bild noch kurz, bevor es losgeht
const ABSCHLUSS_VH = 160;   // nach dem letzten Raum: Bild wird unscharf, Makler erscheint
const FREIGABE = 0.35;      // Anteil geladener Bytes, ab dem man losscrollen darf
const GROB = 8;             // oder: jedes 8. Bild ist da, dann ist der ganze Weg schon grob abgedeckt

type Abschnitt =
  | { art: "intro"; oben: number; hoehe: number }
  | { art: "uebergang"; oben: number; hoehe: number }
  | { art: "gang"; oben: number; hoehe: number; raum: number; t0: number; t1: number; hinein: boolean }
  | { art: "halt"; oben: number; hoehe: number; raum: number }
  | { art: "abschluss"; oben: number; hoehe: number };

type Modus = "intro" | "tour" | "abschluss";

interface Zustand {
  zeit: number;
  deckung: number;     // Weiß über dem Video (Startseite)
  unschaerfe: number;  // 0 bis 1, nach dem letzten Raum
  raum: number;
  modus: Modus;
  offen: boolean;      // im Haltepunkt: Video steht, Text und Fotos scrollen durch
  dunkel: number;      // 0 bis 1, solange Text über dem Bild steht
  zoom: number;        // 0 bis 1, Heranfahren im Haltepunkt
}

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

// Manche Videos haben oben und unten ein paar schwarze Zeilen. Darum vom Rand der Quelle
// immer etwas weglassen, bevor das Bild die Fläche füllt.
const RAND = 0.007;

function zeichneCover(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, W: number, H: number, alpha = 1, zoom = 1) {
  const sx = img.width * RAND, sy = img.height * RAND;
  const sw = img.width - 2 * sx, sh = img.height - 2 * sy;
  // Heranfahren direkt beim Zeichnen statt per CSS: so kommt die Schärfe aus dem Quellbild
  const s = Math.max(W / sw, H / sh) * zoom;
  const w = sw * s, h = sh * s;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, sx, sy, sw, sh, (W - w) / 2, (H - h) / 2, w, h);
  ctx.globalAlpha = 1;
}

const klemme = (x: number) => Math.min(1, Math.max(0, x));
const weich = (x: number) => { const k = klemme(x); return k * k * (3 - 2 * k); };

function Pfeil() {
  return (
    <svg className="pfeil" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8h11M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** termine: Terminbuchung am Ende anbieten (Schalter HOMEVIEW_TERMINE, im ersten Schritt aus). */
export default function Rundgang({ objekt: o, frames, sprache, termine = false }: { objekt: Objekt; frames: FramesMeta; sprache: Sprache; termine?: boolean }) {
  const w = woerter(sprache);
  const s = sprache;
  const n = o.raeume.length;
  const dauer = frames.count / frames.fps;

  const [fortschritt, setFortschritt] = useState(0);
  const [frei, setFrei] = useState(false);
  const [hinweis, setHinweis] = useState(false);
  const [raum, setRaum] = useState(0);
  const [modus, setModus] = useState<Modus>("intro");
  const [detail, setDetail] = useState<number | null>(null);
  const [detailZu, setDetailZu] = useState(false); // Lightbox schließt gerade (Animation läuft)
  // Darstellung aus objekt.json; ?darstellung=film|karte überschreibt sie zum Ausprobieren
  const [darstellung, setDarstellung] = useState<Darstellung>(o.darstellung ?? "karte");
  useEffect(() => {
    const x = new URLSearchParams(window.location.search).get("darstellung");
    if (x === "film" || x === "karte") setDarstellung(x);
  }, []);
  const film = darstellung === "film";
  /** Auswahl auf der Objektseite: Darstellung wechseln und im Link festhalten (Teilen, Neuladen). */
  const waehleDarstellung = useCallback((d: Darstellung) => {
    setDarstellung(d);
    const url = new URL(window.location.href);
    if (d === (o.darstellung ?? "karte")) url.searchParams.delete("darstellung");
    else url.searchParams.set("darstellung", d);
    window.history.replaceState(null, "", url);
  }, [o.darstellung]);
  const filmRef = useRef(film);
  filmRef.current = film;
  const [vollbild, setVollbild] = useState<{ raum: number; foto: number } | null>(null);
  const [terminOffen, setTerminOffen] = useState(false);
  const [fehler, setFehler] = useState(false);

  const buehne = useRef<HTMLDivElement>(null);
  const leinwand = useRef<HTMLCanvasElement>(null);
  const weiss = useRef<HTMLDivElement>(null);
  const leiste = useRef<HTMLOListElement>(null);
  const bloecke = useRef<Map<string, HTMLElement>>(new Map());
  const freiRef = useRef(false);
  const overlayRef = useRef(false);
  const hinweisTimer = useRef<number>(0);
  const zuTimer = useRef<number>(0);
  const blattRef = useRef<HTMLElement>(null);

  const block = useCallback((key: string) => (el: HTMLElement | null) => {
    if (el) bloecke.current.set(key, el);
    else bloecke.current.delete(key);
  }, []);

  useEffect(() => {
    overlayRef.current = detail !== null || vollbild !== null || terminOffen;
    document.documentElement.classList.toggle("gesperrt", overlayRef.current);
  }, [detail, vollbild, terminOffen]);

  /** Lightbox weich schließen: erst die Animation, dann weg. */
  const schliesseDetail = useCallback(() => {
    setDetailZu(true);
    window.clearTimeout(zuTimer.current);
    const ruhig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dauerMs = filmRef.current && !ruhig ? 340 : 0; // nur die Lightbox hat eine Schließ-Animation
    zuTimer.current = window.setTimeout(() => { setDetail(null); setDetailZu(false); }, dauerMs);
  }, []);
  const oeffneDetail = useCallback((i: number) => {
    window.clearTimeout(zuTimer.current);
    setDetailZu(false);
    setDetail(i);
  }, []);
  // Raumwechsel in der Lightbox: wieder oben anfangen
  useEffect(() => { blattRef.current?.scrollTo({ top: 0 }); }, [detail]);

  const zeigeHinweis = useCallback(() => {
    setHinweis(true);
    window.clearTimeout(hinweisTimer.current);
    hinweisTimer.current = window.setTimeout(() => setHinweis(false), 2600);
  }, []);

  // ---------- Hauptschleife: Laden, Scroll-Zuordnung, Zeichnen ----------
  useEffect(() => {
    const canvas = leinwand.current!, ctx = canvas.getContext("2d")!;
    // Bilder werden fast immer skaliert: ohne das glättet der Browser nur grob, das Bild wirkt weich und krisselig
    const glaetten = () => { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; };
    glaetten();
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
    let stillDeckung = 0, zuletztStill = -1; // Deckkraft des Haltepunkt-Standbilds
    // Unschärfe am Ende: Bild über zwei kleine Leinwände verkleinern und wieder groß ziehen
    const klein1 = document.createElement("canvas"), klein2 = document.createElement("canvas");
    const k1 = klein1.getContext("2d")!, k2 = klein2.getContext("2d")!;
    function verwische(W: number, H: number, staerke: number) {
      const w1 = Math.max(1, Math.round(W / 6)), h1 = Math.max(1, Math.round(H / 6));
      const w2 = Math.max(1, Math.round(W / 28)), h2 = Math.max(1, Math.round(H / 28));
      if (klein1.width !== w1 || klein1.height !== h1) { klein1.width = w1; klein1.height = h1; }
      if (klein2.width !== w2 || klein2.height !== h2) { klein2.width = w2; klein2.height = h2; }
      for (const c of [k1, k2]) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high"; }
      k1.drawImage(canvas, 0, 0, W, H, 0, 0, w1, h1);
      k2.drawImage(klein1, 0, 0, w1, h1, 0, 0, w2, h2);
      ctx.globalAlpha = staerke;
      ctx.drawImage(klein2, 0, 0, w2, h2, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    let bildPos = -1;    // angezeigte Bildposition: folgt dem Scrollen, rastet im Stillstand auf ein ganzes Bild ein

    // Ab hier darf man weiter: die Sperr-Listener sind nicht passiv und bremsen auf dem Handy
    // jedes Wischen, darum kommen sie sofort weg
    function gibFrei() {
      freiRef.current = true;
      setFrei(true);
      setHinweis(false);
      entsperren();
    }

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
    // grober Durchgang: alle Bilder im Abstand GROB, das sind die ersten in der Reihenfolge
    const grobAnzahl = Math.ceil(frames.count / GROB);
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
        if (!freiRef.current && (anteil >= FREIGABE || anzahl >= grobAnzahl)) gibFrei();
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
        // fertig: auf 100 %, auch wenn einzelne Bilder gefehlt haben
        setFortschritt(100);
        if (!freiRef.current) gibFrei();
      }
    })();

    // Haltezeit = Zeit des gewählten Standbilds, damit Bild und Standbild übereinstimmen
    const haltZeit = o.raeume.map((r) => (frames.halt?.[r.id] ? frames.halt[r.id].bild / frames.fps : r.halt));

    // --- Abschnitte aus dem DOM vermessen ---
    let abschnitte: Abschnitt[] = [];
    let maxFreiScroll = 0;
    let texte: { oben: number; unten: number }[] = []; // Lage der Raumtexte, fürs Abdunkeln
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
      liste.push({ art: "abschluss", oben: y(b.get("abschluss")), hoehe: h(b.get("abschluss")) });
      abschnitte = liste;
      texte = o.raeume.map((_, i) => {
        const el = b.get(`text-${i}`);
        return { oben: y(el), unten: y(el) + h(el) };
      });
      maxFreiScroll = Math.max(0, liste[0].oben + liste[0].hoehe - window.innerHeight);

      // Leinwand nur neu anlegen, wenn sich die Größe wirklich ändert (das leert sie),
      // und sofort wieder zeichnen, damit nichts aufblitzt
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const bw = canvas.clientWidth || buehne.current?.clientWidth || window.innerWidth;
      const bh = canvas.clientHeight || buehne.current?.clientHeight || window.innerHeight;
      const W = Math.round(bw * dpr), H = Math.round(bh * dpr);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
        glaetten(); // neue Größe setzt den Zustand der Leinwand zurück
        zuletzt = -1;
        bedarf = true;
        male(true);
      }
    }

    // --- Scrollposition -> Zustand ---
    function zustand(sy: number): Zustand {
      const vh = window.innerHeight;
      let z: Zustand = { zeit: o.raeume[0]?.von ?? 0, deckung: 1, unschaerfe: 0, raum: 0, modus: "intro", offen: false, dunkel: 0, zoom: 0 };
      for (const a of abschnitte) {
        if (sy < a.oben || sy >= a.oben + Math.max(a.hoehe, 1)) continue;
        const f = a.hoehe > 0 ? (sy - a.oben) / a.hoehe : 0;
        if (a.art === "gang") {
          z = { ...z, zeit: a.t0 + (a.t1 - a.t0) * f, raum: a.raum, modus: "tour", offen: false };
        } else if (a.art === "halt") {
          // langsam heran und am Ende wieder zurück, damit das Video ohne Sprung weiterläuft
          z = { ...z, zeit: haltZeit[a.raum], raum: a.raum, modus: "tour", offen: true, zoom: filmRef.current ? 0.5 - 0.5 * Math.cos(2 * Math.PI * f) : 0 };
        } else if (a.art === "abschluss") {
          z = { ...z, zeit: dauer, raum: n - 1, modus: "tour" };
        }
        break;
      }
      // Dunkler nur, solange Text über dem Bild steht: weich an den Rändern des Texts
      for (const tx of texte) {
        const sichtbar = Math.min(sy + vh, tx.unten) - Math.max(sy, tx.oben);
        if (sichtbar > 0) z.dunkel = Math.max(z.dunkel, weich(sichtbar / (0.35 * vh)));
      }
      // Weiß der Startseite: Das Video kommt, sobald ihre letzte Zeile in der oberen Bildhälfte steht
      const intro = abschnitte[0];
      if (intro) {
        const introEnde = intro.oben + intro.hoehe;
        z.deckung = klemme(1 - (sy - (introEnde - 0.55 * vh)) / (0.85 * vh));
        if (z.deckung > 0.35) { z.modus = "intro"; z.offen = false; }
      }
      // Nach dem letzten Raum: Bild wird unscharf, der Makler erscheint
      const ab = abschnitte.at(-1);
      if (ab && ab.art === "abschluss") {
        z.unschaerfe = klemme((sy - ab.oben + 0.1 * vh) / (0.45 * vh));
        if (z.unschaerfe > 0.4) { z.modus = "abschluss"; z.offen = false; z.zeit = dauer; }
      }
      return z;
    }

    // --- Zeichnen ---
    let ziel = zustand(window.scrollY);
    let zeit = ziel.zeit;
    let deckung = ziel.deckung;
    let unschaerfe = ziel.unschaerfe, zuletztUnschaerfe = -1;
    let dunkel = ziel.dunkel, zuletztDunkel = -1;
    let zoom = ziel.zoom, zuletztZoom = -1;
    let zuletztVerwischt = -1;
    let letzterRaum = -1, letzterModus = "";
    let raf = 0;

    // Nächstes geladenes Bild, bevorzugt davor (beim Vorwärtsscrollen springt das Bild so nie voraus)
    function naechstesBild(i: number) {
      if (bilder[i]) return i;
      for (let d = 1; d < frames.count; d++) {
        if (i - d >= 0 && bilder[i - d]) return i - d;
        if (i + d < frames.count && bilder[i + d]) return i + d;
        if (i - d < 0 && i + d >= frames.count) break;
      }
      return -1;
    }

    function male(erzwingen = false) {
      const diff = ziel.zeit - zeit;
      const bewegt = Math.abs(diff) > 0.004;
      zeit = bewegt ? zeit + diff * 0.2 : ziel.zeit;
      const dd = ziel.deckung - deckung;
      deckung = Math.abs(dd) > 0.004 ? deckung + dd * 0.25 : ziel.deckung;
      const du = ziel.unschaerfe - unschaerfe;
      unschaerfe = Math.abs(du) > 0.004 ? unschaerfe + du * 0.2 : ziel.unschaerfe;
      const dk = ziel.dunkel - dunkel;
      dunkel = Math.abs(dk) > 0.004 ? dunkel + dk * 0.15 : ziel.dunkel;
      const dz = ziel.zoom - zoom;
      zoom = Math.abs(dz) > 0.0005 ? zoom + dz * 0.12 : ziel.zoom;
      if (dunkel !== zuletztDunkel) {
        zuletztDunkel = dunkel;
        buehne.current?.style.setProperty("--dunkel", (dunkel * DUNKEL).toFixed(3));
      }
      // Zustand für die Oberfläche immer melden, auch wenn das Bild stillsteht (z. B. im Haltepunkt)
      if (ziel.raum !== letzterRaum) { letzterRaum = ziel.raum; setRaum(ziel.raum); }
      if (ziel.modus !== letzterModus) { letzterModus = ziel.modus; setModus(ziel.modus); }
      if (weiss.current) weiss.current.style.opacity = String(deckung);
      if (unschaerfe !== zuletztUnschaerfe) {
        zuletztUnschaerfe = unschaerfe;
        buehne.current?.style.setProperty("--unschaerfe", unschaerfe.toFixed(3));
      }
      if (leiste.current) leiste.current.style.setProperty("--fort", String(Math.min(1, zeit / dauer)));

      const raumDaten = o.raeume[ziel.raum];
      const still = raumDaten && haltBilder[raumDaten.id];
      // Standbild nur im Haltepunkt und erst, wenn das Video dort angekommen ist
      const imHalt = ziel.offen && Math.abs(ziel.zeit - haltZeit[ziel.raum]) < 0.001;
      const stillZiel = still && imHalt && !bewegt ? 1 : 0;
      const ds = stillZiel - stillDeckung;
      stillDeckung = Math.abs(ds) > 0.02 ? stillDeckung + ds * 0.18 : stillZiel;
      // Im Stillstand nie zwischen zwei Bildern stehen bleiben: halb überblendet sieht man beide, also doppelt
      const fpos = Math.min(frames.count - 1, Math.max(0, zeit * frames.fps));
      const bildZiel = bewegt ? fpos : Math.round(fpos);
      const altPos = bildPos;
      bildPos = bewegt || bildPos < 0 || Math.abs(bildZiel - bildPos) < 0.01 || Math.abs(bildZiel - bildPos) > 2
        ? bildZiel
        : bildPos + (bildZiel - bildPos) * 0.3;
      if (!erzwingen && !bewegt && !bedarf && zuletzt === zeit && zuletztStill === stillDeckung && altPos === bildPos && zuletztZoom === zoom && zuletztVerwischt === unschaerfe) return;
      bedarf = false;

      const W = canvas.width, H = canvas.height;
      const z = 1 + zoom * ZOOM;
      let gezeichnet = true;

      if (still && stillDeckung >= 1) {
        ctx.clearRect(0, 0, W, H);
        zeichneCover(ctx, still, W, H, 1, z);
      } else {
        const a = Math.floor(bildPos), b = Math.min(frames.count - 1, a + 1);
        // steile Überblendung: meist ist genau ein Bild ganz zu sehen, nur kurz dazwischen beide
        const roh = bildPos - a;
        const k = klemme((roh - 0.3) / 0.4), mix = k * k * (3 - 2 * k);
        const ia = naechstesBild(a);
        if (ia >= 0) {
          ctx.clearRect(0, 0, W, H);
          zeichneCover(ctx, bilder[ia]!, W, H, 1, z);
          // Zwischen echten Nachbarn überblenden, damit die Bewegung bei wenigen Bildern pro Sekunde fließt
          if (ia === a && bilder[b] && b !== a && mix > 0.02) zeichneCover(ctx, bilder[b]!, W, H, mix, z);
          // Standbild im Haltepunkt sanft einblenden statt hart umzuschalten
          if (still && stillDeckung > 0) zeichneCover(ctx, still, W, H, stillDeckung, z);
        } else if (still) {
          // noch kein Videobild da: Standbild des Raums statt leerer Fläche
          ctx.clearRect(0, 0, W, H);
          zeichneCover(ctx, still, W, H, 1, z);
        }
        else gezeichnet = false; // altes Bild stehen lassen (und nicht noch einmal verwischen)
      }
      if (gezeichnet && unschaerfe > 0.005) verwische(W, H, Math.min(1, unschaerfe * 1.4));
      zuletzt = zeit;
      zuletztStill = stillDeckung;
      zuletztZoom = zoom;
      zuletztVerwischt = unschaerfe;
    }

    function zeichne() {
      raf = requestAnimationFrame(zeichne);
      male();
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
        if (ziel.closest("input, textarea, button, select, a")) return;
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
    deckung = ziel.deckung;
    raf = requestAnimationFrame(zeichne);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    // Sperre nur, solange noch nicht genug geladen ist
    let gesperrt = false;
    function entsperren() {
      if (!gesperrt) return;
      gesperrt = false;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
    }
    if (!freiRef.current) {
      gesperrt = true;
      window.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("touchstart", onTouchStart, { passive: true });
      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("keydown", onKey);
    }
    const ro = new ResizeObserver(onResize);
    bloecke.current.forEach((el) => ro.observe(el));
    document.fonts?.ready.then(onResize);

    return () => {
      abbruch.abort();
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      entsperren();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [o, frames, n, dauer, zeigeHinweis]);

  // Esc schließt das oberste Blatt
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (vollbild && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        const anzahl = o.raeume[vollbild.raum].fotos.length;
        const d = e.key === "ArrowLeft" ? -1 : 1;
        setVollbild({ raum: vollbild.raum, foto: (vollbild.foto + d + anzahl) % anzahl });
        return;
      }
      if (e.key !== "Escape") return;
      if (vollbild) setVollbild(null);
      else if (detail !== null) schliesseDetail();
      else setTerminOffen(false);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [vollbild, detail, o, schliesseDetail]);

  /** Zu einem Raum springen: so, dass sein Name im oberen Drittel steht und das Video schon hält. */
  const springe = useCallback((i: number, sanft = false) => {
    const halt = bloecke.current.get(`halt-${i}`);
    const inhalt = bloecke.current.get(`text-${i}`) ?? bloecke.current.get(`karte-${i}`);
    if (!halt || !inhalt) return;
    const vh = window.innerHeight;
    const k = inhalt.getBoundingClientRect(), h = halt.getBoundingClientRect();
    const oben = h.top + window.scrollY + 2;
    let ziel: number;
    if (inhalt.classList.contains("karte")) {
      // Karte mitten ins Bild
      const unten = h.bottom + window.scrollY - vh * 0.5;
      ziel = Math.min(Math.max(k.top + window.scrollY - Math.max(vh * 0.12, (vh - k.height) / 2), oben), Math.max(oben, unten));
    } else {
      // Raumname ins obere Drittel
      ziel = Math.max(oben, k.top + window.scrollY - vh * 0.3);
    }
    window.scrollTo({ top: ziel, behavior: (sanft ? "smooth" : "instant") as ScrollBehavior });
  }, []);

  /** Von der Startseite in den Rundgang: sanft bis zum ersten Raum. */
  const starte = useCallback(() => {
    if (!freiRef.current) { zeigeHinweis(); return; }
    const el = bloecke.current.get("rein-0");
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + 2, behavior: "smooth" });
  }, [zeigeHinweis]);

  const offen = detail !== null || vollbild !== null || terminOffen;
  const stil = (o.akzent ? { "--akzent": o.akzent } : {}) as CSSProperties;
  const firma = o.makler.firma ?? o.makler.name;
  const mass = (i: number) => {
    const b = box(o.raeume[i].form);
    return { qm: qm(flaeche(o.raeume[i].form), s), seiten: `${zahl(b.w, s, 2)} × ${zahl(b.h, s, 2)} m` };
  };
  const geschossName = (id: string) => t(o.geschosse.find((g) => g.id === id)?.name, s);
  // Rückweg am Ende: die Seite des Maklers. Beispielobjekte führen zurück zur Übersicht.
  const rueckweg = o.makler.website ?? (o.demo ? `/${s}` : null);
  const rueckText = o.makler.website ? w.zurueckZu(firma) : w.zurUebersicht;

  /** Infokarte eines Raums: die ganze Karte ist ein Knopf zur Raumansicht. */
  const karte = (i: number) => {
    const x = o.raeume[i];
    const m = mass(i);
    return (
      <button
        type="button"
        className="karte"
        ref={block(`karte-${i}`)}
        onClick={() => oeffneDetail(i)}
        aria-label={`${t(x.name, s)}: ${w.raumAnsehen}`}
      >
        <span className="karte-zaehler">
          {w.raumVon(i + 1, n)}
          {o.geschosse.length > 1 && <> · {geschossName(x.geschoss)}</>}
        </span>
        <span className="karte-name">{t(x.name, s)}</span>
        <span className="karte-mass zahl">{m.qm} <i>·</i> {m.seiten}</span>
        <span className="karte-mehr">
          {x.satz && <span className="karte-satz">{t(x.satz, s)}</span>}
          {x.merkmale.length > 0 && (
            <span className="karte-merkmale">
              {x.merkmale.map((y, k) => <span key={k}>{t(y, s)}</span>)}
            </span>
          )}
          {x.fotos.length > 0 && (
            <span className="karte-fotos">
              {x.fotos.slice(0, 3).map((f, k) => (
                <span key={f.datei} data-mehr={k === 2 && x.fotos.length > 3 ? `+${x.fotos.length - 3}` : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={pfad(o.id, f.datei)} alt="" loading="lazy" />
                </span>
              ))}
            </span>
          )}
        </span>
        <span className="karte-fuss">
          <span>{w.raumAnsehen}</span>
          {x.fotos.length > 0 && <span className="karte-anzahl">{x.fotos.length} {x.fotos.length === 1 ? w.foto : w.fotos}</span>}
          <Pfeil />
        </span>
      </button>
    );
  };

  /** Darstellung film: Inhalt eines Raums, direkt über dem Video: Name, Maße, Satz, Stichworte, dann die Fotos. */
  const raumInhalt = (i: number) => {
    const x = o.raeume[i];
    const m = mass(i);
    return (
      <>
        <div className="raum-text" ref={block(`text-${i}`)}>
          <p className="raum-zaehler">
            {w.raumVon(i + 1, n)}
            {o.geschosse.length > 1 && <> · {geschossName(x.geschoss)}</>}
          </p>
          <h2 className="raum-name">{t(x.name, s)}</h2>
          <p className="raum-mass zahl">{m.qm} <i>·</i> {m.seiten}</p>
          {x.satz && <p className="raum-satz">{t(x.satz, s)}</p>}
          {x.merkmale.length > 0 && (
            <p className="raum-merkmale">{x.merkmale.map((y, k) => <span key={k}>{t(y, s)}</span>)}</p>
          )}
          <button type="button" className="raum-link" onClick={() => oeffneDetail(i)}>
            {w.alleFotosUndPlan} <Pfeil />
          </button>
        </div>
        {x.fotos.length > 0 && (
          <div className="raum-fotos">
            {x.fotos.slice(0, 4).map((f, k) => (
              <button
                key={f.datei}
                type="button"
                className="raum-foto"
                data-seite={k % 2 === 0 ? "rechts" : "links"}
                onClick={() => setVollbild({ raum: i, foto: k })}
                aria-label={`${t(f.alt, s)}, ${w.gross}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={pfad(o.id, f.datei)} alt={t(f.alt, s)} loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </>
    );
  };

  return (
    <div className="rundgang" data-darstellung={darstellung} data-modus={modus} data-overlay={offen ? "" : undefined} style={stil}>
      {/* ---------- feste Bühne ---------- */}
      <div className="buehne" ref={buehne}>
        <canvas className="bild" ref={leinwand} aria-hidden="true" />
        <div className="schleier" aria-hidden="true" />
        <div className="weiss" ref={weiss} aria-hidden="true" />

        {/* Abschluss: Logo und Website des Maklers über dem unscharfen Bild */}
        <div className="abschluss" aria-hidden={modus !== "abschluss"}>
          <div className="abschluss-innen">
            {o.makler.logo
              // eslint-disable-next-line @next/next/no-img-element
              ? <img className="abschluss-logo" src={o.makler.logo} alt={firma} />
              : <p className="abschluss-firma">{firma}</p>}
            {termine && (
              <button type="button" className="haupt" onClick={() => setTerminOffen(true)} tabIndex={modus === "abschluss" ? 0 : -1}>
                {w.termin}
              </button>
            )}
            {rueckweg && (
              <a className={termine ? "leise-knopf" : "haupt"} href={rueckweg} tabIndex={modus === "abschluss" ? 0 : -1}>
                {rueckText} {!termine && <Pfeil />}
              </a>
            )}
            <button type="button" className="leise-knopf" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} tabIndex={modus === "abschluss" ? 0 : -1}>
              {w.vonVorn}
            </button>
          </div>
        </div>

        <p className={`lade-hinweis${hinweis ? " sichtbar" : ""}`} role="status">
          {fehler ? w.ladeFehler : w.ladeHinweis(fortschritt)}
        </p>
      </div>

      {/* Logo und Raumleiste liegen über der Bühne und über den durchlaufenden Karten */}
      <div className="marke" aria-hidden={modus !== "tour"}>
        {o.makler.logo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={o.makler.logo} alt={firma} />
          : <span>{firma}</span>}
      </div>

      {/* Raumleiste: Fortschritt je Raum, Antippen springt dorthin */}
      <nav className="raumleiste" aria-label={w.raeumeImRundgang} aria-hidden={modus !== "tour"}>
        <ol ref={leiste}>
          {o.raeume.map((x, i) => {
            const a = x.von / dauer, b = (i + 1 < n ? o.raeume[i + 1].von : dauer) / dauer;
            return (
              <li key={x.id} style={{ "--a": a, "--b": b } as CSSProperties}>
                <button type="button" onClick={() => springe(i, true)} aria-current={i === raum ? "step" : undefined} tabIndex={modus === "tour" ? 0 : -1}>
                  <span className="spur"><span /></span>
                  <span className="raumleiste-name">{t(x.name, s)}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Film: Knopf zur Lightbox des aktuellen Raums, am Rechner unten rechts, am Handy unten mittig */}
      {film && <button
        type="button"
        className="raum-mehr-knopf"
        onClick={() => oeffneDetail(raum)}
        aria-hidden={modus !== "tour"}
        tabIndex={modus === "tour" ? 0 : -1}
      >
        {w.mehrZumRaum} <Pfeil />
      </button>}

      {/* ---------- Startseite des Objekts ---------- */}
      <section className="intro" ref={block("intro")}>
        <Einstieg o={o} frames={frames} s={s} fortschritt={fortschritt} frei={frei} fehler={fehler} onStart={starte} darstellung={darstellung} onDarstellung={waehleDarstellung} />
      </section>
      <div className="abstand" ref={block("uebergang")} style={{ height: `${UEBERGANG_VH}svh` }} />

      {/* ---------- Räume ---------- */}
      {o.raeume.map((x, i) => {
        const nv = i + 1 < n ? o.raeume[i + 1].von : dauer;
        return (
          <div key={x.id} className="raum-abschnitt">
            <div className="abstand" ref={block(`rein-${i}`)} style={{ height: `${Math.max(0, x.halt - x.von) * VH_PRO_SEK[darstellung]}svh` }} />
            <div className="halt" ref={block(`halt-${i}`)}>{film ? raumInhalt(i) : karte(i)}</div>
            <div className="abstand" ref={block(`raus-${i}`)} style={{ height: `${Math.max(0, nv - x.halt) * VH_PRO_SEK[darstellung]}svh` }} />
          </div>
        );
      })}
      <div className="abstand" ref={block("abschluss")} style={{ height: `${ABSCHLUSS_VH}svh` }} />

      {/* ---------- Raumansicht: Fotos zuerst, dann Plan und Daten ---------- */}
      {detail !== null && (() => {
        const d = o.raeume[detail];
        const m = mass(detail);
        return (
          <div className={film ? "overlay lightbox" : "overlay"} data-zu={detailZu ? "" : undefined} role="dialog" aria-modal="true" aria-label={t(d.name, s)} onClick={(e) => e.target === e.currentTarget && schliesseDetail()}>
            <article className="blatt" ref={blattRef}>
              <div className="blatt-inhalt" key={detail}>
                <header className="blatt-kopf">
                  <div>
                    <p className="blatt-zaehler">{w.raumVon(detail + 1, n)}</p>
                    <h2>{t(d.name, s)}</h2>
                    <p className="blatt-mass zahl">{m.qm} · {m.seiten}</p>
                  </div>
                  <button type="button" className="schliessen" onClick={schliesseDetail} aria-label={w.schliessen}>
                    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                  </button>
                </header>

                <p className="blatt-satz">{t(d.satz, s)}</p>

                {d.fotos.length > 0 && (
                  <div className="blatt-fotos" data-anzahl={Math.min(d.fotos.length, 3)}>
                    {d.fotos.map((f, k) => (
                      <figure key={f.datei}>
                        <button type="button" onClick={() => setVollbild({ raum: detail, foto: k })} aria-label={`${t(f.alt, s)}, ${w.gross}`}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={pfad(o.id, f.datei)} alt={t(f.alt, s)} loading={k < 2 ? "eager" : "lazy"} />
                        </button>
                        <figcaption>{t(f.alt, s)}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}

                <div className="blatt-text">
                  <p>{t(d.text, s)}</p>
                  {d.merkmale.length > 0 && (
                    <ul className="merkmale">{d.merkmale.map((x, k) => <li key={k}>{t(x, s)}</li>)}</ul>
                  )}
                </div>

                <div className="blatt-plan">
                  <RaumPlan form={d.form} sprache={s} label={`${w.grundriss} ${t(d.name, s)}`} />
                  <Liste zeilen={[
                    [w.flaeche, qm(flaeche(d.form), s, 2)],
                    [w.masse, m.seiten],
                    ...(d.deckenhoehe ? [[w.deckenhoehe, meter(d.deckenhoehe, s)] as [string, string]] : []),
                    ...(o.geschosse.length > 1 ? [[w.geschoss, geschossName(d.geschoss)] as [string, string]] : []),
                  ]} />
                </div>

                {d.fotos.some((f) => f.quelle) && (
                  <p className="blatt-quelle">{w.quellen}: {[...new Set(d.fotos.map((f) => f.quelle).filter(Boolean))].join(", ")}</p>
                )}

                <nav className="blatt-nav">
                  {detail > 0 && (
                    <button type="button" className="zurueck" onClick={() => setDetail(detail - 1)}>
                      <span>{w.vorher}</span>{t(o.raeume[detail - 1].name, s)}
                    </button>
                  )}
                  {detail < n - 1 && (
                    <button type="button" className="weiter" onClick={() => setDetail(detail + 1)}>
                      <span>{w.danach}</span>{t(o.raeume[detail + 1].name, s)}
                    </button>
                  )}
                </nav>

                {film && <a className="blatt-gesamt" href={`/${s}/${o.id}/expose`}>
                  <span>
                    <strong>{w.gesamtansicht}</strong>
                    {w.gesamtansichtText}
                  </span>
                  <Pfeil />
                </a>}
              </div>
            </article>
          </div>
        );
      })()}

      {terminOffen && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={w.termin} onClick={(e) => e.target === e.currentTarget && setTerminOffen(false)}>
          <div className="blatt">
            <header className="blatt-kopf">
              <h2>{w.termin}</h2>
              <button type="button" className="schliessen" onClick={() => setTerminOffen(false)} aria-label={w.schliessen}>
                <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
            </header>
            <p className="blatt-satz">{w.terminText}</p>
            <Termin objektId={o.id} sprache={s} />
          </div>
        </div>
      )}

      {vollbild && (() => {
        const fotos = o.raeume[vollbild.raum].fotos;
        const f = fotos[vollbild.foto];
        const geh = (d: number) => setVollbild({ raum: vollbild.raum, foto: (vollbild.foto + d + fotos.length) % fotos.length });
        return (
          <div className="overlay vollbild" role="dialog" aria-modal="true" aria-label={t(f.alt, s)} onClick={(e) => e.target === e.currentTarget && setVollbild(null)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pfad(o.id, f.datei)} alt={t(f.alt, s)} />
            <p className="vollbild-text">{t(f.alt, s)} <span className="zahl">{vollbild.foto + 1} / {fotos.length}</span></p>
            {fotos.length > 1 && (
              <>
                <button type="button" className="vollbild-geh zurueck" onClick={() => geh(-1)} aria-label={w.fotoVorher}><Pfeil /></button>
                <button type="button" className="vollbild-geh weiter" onClick={() => geh(1)} aria-label={w.fotoDanach}><Pfeil /></button>
              </>
            )}
            <button type="button" className="schliessen" onClick={() => setVollbild(null)} aria-label={w.schliessen}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            </button>
          </div>
        );
      })()}
    </div>
  );
}
