// Datenformat eines Objekts (public/objekte/<id>/objekt.json) und Hilfsfunktionen.
// Diese Datei ist client-sicher: kein Dateisystem, nur Typen und reine Funktionen.

export type Sprache = "de" | "en";
export const SPRACHEN: Sprache[] = ["de", "en"];

/** Zweisprachiger Text. */
export type T = { de: string; en: string };

/** Punkt im Grundriss, in Metern. */
export type Punkt = [number, number];

export interface Foto {
  datei: string;
  alt: T;
  quelle?: string;
}

export interface Raum {
  id: string;
  name: T;
  geschoss: string;
  /** Sekunde im Video, ab der man den Raum betritt. */
  von: number;
  /** Sekunde im Video, an der die Tour im Raum anhält. */
  halt: number;
  /** Umriss in Metern, im Uhrzeigersinn. */
  form: Punkt[];
  deckenhoehe?: number;
  satz: T;
  text: T;
  merkmale: T[];
  fotos: Foto[];
}

export interface Nebenraum {
  name: T;
  geschoss: string;
  form: Punkt[];
}

export interface Geschoss {
  id: string;
  name: T;
}

export type Angebot =
  | { art: "kauf"; kaufpreis: number; hausgeld?: number; provision?: T }
  | {
      art: "miete";
      kaltmiete: number;
      nebenkosten?: number;
      heizkosten?: number;
      kaution?: number;
      provision?: T;
    };

export interface Weg {
  ziel: T;
  minuten: number;
  art: "fuss" | "rad" | "oepnv" | "auto";
}

export interface Makler {
  /** Kennung für die Terminverwaltung (Tabelle makler.slug). */
  id: string;
  name: string;
  firma?: string;
  telefon?: string;
  email?: string;
  foto?: string;
  logo?: string;
  /** Seite des Maklers, auf die der Knopf am Ende des Rundgangs zurückführt (am besten die Exposé-Seite des Objekts). */
  website?: string;
}

export interface Objekt {
  id: string;
  demo?: boolean;
  /** Akzentfarbe des Maklers (Knöpfe, Fortschritt, Raumplan). */
  akzent?: string;
  titel: T;
  kurz: T;
  beschreibung: T;
  adresse: { strasse?: string; plz: string; ort: string; stadtteil?: string };
  angebot: Angebot;
  eckdaten: {
    wohnflaeche: number;
    grundstueck?: number;
    zimmer: number;
    baujahr?: number;
    etage?: T;
    bezug?: T;
    heizung?: T;
    energie?: { klasse: string; wert: number; art: T };
    stellplatz?: T;
  };
  ausstattung: T[];
  geschosse: Geschoss[];
  raeume: Raum[];
  nebenraeume?: Nebenraum[];
  lage: { lat: number; lng: number; radius: number; text: T; wege: Weg[] };
  makler: Makler;
  termine?: { dauer?: number };
  /** Zuordnung zum Objekt in onOffice: Datensatz-ID oder externe Objektnummer. */
  onoffice?: { id?: number; objektnr?: string };
  quellen?: T;
}

export interface FramesMeta {
  fps: number;
  count: number;
  sizes: Record<string, { w: number; h: number; bytes: number }>;
  /** Pro Raum das schärfste Bild rund um den Haltepunkt (Index ab 0) und die Standbilder. */
  halt?: Record<string, { bild: number; varianten: string[] }>;
  /** Wann die Bilder erzeugt wurden. Hängt als ?v= an den Adressen, damit Browser nach neuem
   *  Video nicht die alten Bilder aus dem Zwischenspeicher zeigen (gleiche Dateinamen). */
  stand?: string;
}

export interface ObjektDaten {
  objekt: Objekt;
  frames: FramesMeta;
}

// ---------- Hilfsfunktionen ----------

export const t = (text: T | undefined, s: Sprache) => (text ? text[s] || text.de : "");

/** Basis-URL der Medien. Leer = aus public/objekte, sonst z. B. ein Supabase-Storage-Bucket. */
const MEDIEN = (process.env.NEXT_PUBLIC_MEDIEN_BASIS ?? "").replace(/\/$/, "") || "/objekte";

export const pfad = (id: string, datei: string) => `${MEDIEN}/${id}/${datei}`;

const version = (stand?: string) => (stand ? `?v=${encodeURIComponent(stand)}` : "");

export const bildUrl = (id: string, variante: string, nr: number, stand?: string) =>
  `${MEDIEN}/${id}/frames/${variante}/${String(nr + 1).padStart(4, "0")}.webp${version(stand)}`;

export const haltUrl = (id: string, variante: string, raumId: string, stand?: string) =>
  `${MEDIEN}/${id}/frames/halt/${variante}/${raumId}.webp${version(stand)}`;

export function flaeche(form: Punkt[]) {
  let a = 0;
  for (let i = 0; i < form.length; i++) {
    const [x1, y1] = form[i];
    const [x2, y2] = form[(i + 1) % form.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

export function box(form: Punkt[]) {
  const xs = form.map((p) => p[0]);
  const ys = form.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Schwerpunkt eines Polygons (für den Punkt im Grundriss). */
export function mitte(form: Punkt[]): Punkt {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < form.length; i++) {
    const [x1, y1] = form[i];
    const [x2, y2] = form[(i + 1) % form.length];
    const f = x1 * y2 - x2 * y1;
    a += f;
    cx += (x1 + x2) * f;
    cy += (y1 + y2) * f;
  }
  if (Math.abs(a) < 1e-9) {
    const b = box(form);
    return [b.x + b.w / 2, b.y + b.h / 2];
  }
  const schwer: Punkt = [cx / (3 * a), cy / (3 * a)];
  return innenPunkt(form, schwer);
}

function innen(form: Punkt[], [px, py]: Punkt) {
  let drin = false;
  for (let i = 0, j = form.length - 1; i < form.length; j = i++) {
    const [xi, yi] = form[i], [xj, yj] = form[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}

function randAbstand(form: Punkt[], [px, py]: Punkt) {
  let d = Infinity;
  for (let i = 0; i < form.length; i++) {
    const [x1, y1] = form[i], [x2, y2] = form[(i + 1) % form.length];
    const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l));
    d = Math.min(d, Math.hypot(px - x1 - u * dx, py - y1 - u * dy));
  }
  return d;
}

// Bei L-förmigen Räumen liegt der Schwerpunkt nahe der Innenecke. Dann ein Punkt
// mit möglichst viel Abstand zu allen Wänden, damit Beschriftung und Punkt im Raum stehen.
function innenPunkt(form: Punkt[], schwer: Punkt): Punkt {
  const b = box(form);
  const genug = Math.min(b.w, b.h) * 0.3;
  if (innen(form, schwer) && randAbstand(form, schwer) >= genug) return schwer;
  let best = schwer, wert = -Infinity;
  const n = 40;
  for (let i = 1; i < n; i++) {
    for (let j = 1; j < n; j++) {
      const p: Punkt = [b.x + (b.w * i) / n, b.y + (b.h * j) / n];
      if (!innen(form, p)) continue;
      const v = randAbstand(form, p) - 0.1 * Math.hypot(p[0] - schwer[0], p[1] - schwer[1]);
      if (v > wert) { wert = v; best = p; }
    }
  }
  return best;
}

/** Ausdehnung eines Geschosses in Metern (alle Räume und Nebenräume). */
export function geschossBox(o: Objekt, geschoss: string) {
  const punkte = [
    ...o.raeume.filter((r) => r.geschoss === geschoss).flatMap((r) => r.form),
    ...(o.nebenraeume ?? []).filter((r) => r.geschoss === geschoss).flatMap((r) => r.form),
  ];
  return box(punkte.length ? punkte : [[0, 0], [1, 1]]);
}

const zahlFormat = (s: Sprache, stellen = 0) =>
  new Intl.NumberFormat(s === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: stellen,
    maximumFractionDigits: stellen,
  });

export const zahl = (n: number, s: Sprache, stellen = 0) => zahlFormat(s, stellen).format(n);

export const euro = (n: number, s: Sprache) =>
  new Intl.NumberFormat(s === "de" ? "de-DE" : "en-GB", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(n);

export const meter = (n: number, s: Sprache) => `${zahl(n, s, 2)} m`;
export const qm = (n: number, s: Sprache, stellen = 1) => `${zahl(n, s, stellen)} m²`;

export function preisZeile(o: Objekt, s: Sprache) {
  const a = o.angebot;
  if (a.art === "kauf") return euro(a.kaufpreis, s);
  return euro(a.kaltmiete, s);
}

/** Warmmiete = Kaltmiete + Nebenkosten + Heizkosten. */
export function warmmiete(o: Objekt) {
  const a = o.angebot;
  if (a.art !== "miete") return 0;
  return a.kaltmiete + (a.nebenkosten ?? 0) + (a.heizkosten ?? 0);
}
