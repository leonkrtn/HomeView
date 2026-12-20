/* Typen und Helfer, die auch im Browser laufen (kein Dateisystem). */

export type Raum = {
  name: string;
  qm: number;
  von: number;
  bis: number;
  /** Rechteck im Grundriss: x, y, Breite, Höhe (viewBox-Koordinaten) */
  flaeche?: [number, number, number, number];
  /** Punkte, die der Marker in diesem Raum abläuft */
  weg?: [number, number][];
  /** Ein kurzer Satz zum Raum, erscheint unter dem Raumnamen */
  info?: string;
  /** Stichworte zum Raum */
  merkmale?: string[];
};

export type WohnungConfig = {
  demo?: boolean;
  titel: string;
  /** Ein Satz für die Übersicht und das Exposé */
  kurz?: string;
  adresse: string;
  preis: string;
  preisArt?: string;
  /** Preis als Zahl in Euro, für „Preis pro m²“ */
  preisWert?: number;
  flaeche: number;
  zimmer: number | string;
  etage: string;
  beschreibung?: string;
  /** Weitere Eckdaten als [Bezeichnung, Wert] */
  details?: [string, string][];
  ausstattung?: string[];
  akzent?: string;
  videoQuelle?: string;
  vhProSekunde?: number;
  /** Bildnummer (ab 1) für das Vorschaubild auf der Übersicht */
  titelbild?: number;
  grundriss: { datei: string; viewBox: [number, number, number, number] };
  raeume: Raum[];
  makler: { name: string; firma?: string; foto?: string; telefon?: string; email?: string };
};

export type FramesMeta = {
  fps: number;
  count: number;
  sizes: Record<string, { w: number; h: number; bytes: number }>;
};

export type Wohnung = { slug: string; config: WohnungConfig; frames: FramesMeta };

export const bildUrl = (slug: string, groesse: string, nr: number) =>
  `/wohnungen/${slug}/frames/${groesse}/${String(nr).padStart(4, "0")}.webp`;

export const initialen = (name: string) =>
  name.split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 2).toUpperCase();

export const euro = (n: number) =>
  n.toLocaleString("de-DE", { maximumFractionDigits: 0 }) + " €";

export const zahl = (n: number) => String(n).replace(".", ",");
