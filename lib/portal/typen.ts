// Datenformat für Anfragen, Makler-Konten und Einreichungen. Client-sicher: nur Typen und
// reine Funktionen.

/** Erste Anfrage über /de/anfrage: nur Kontakt und ein paar Eckdaten, keine Dateien. */
export interface Anfrage {
  id: string;
  erstellt: string;
  stand: "neu" | "angenommen" | "abgelehnt";
  firma: string;
  name: string;
  email: string;
  telefon: string;
  website: string;
  objekt: { art: "kauf" | "miete" | ""; ort: string; wohnflaeche: string; zimmer: string };
  nachricht: string;
  /** Nach dem Annehmen: Konto und angelegtes Projekt. */
  kontoId?: string;
  einreichungId?: string;
}

/** Konto eines Maklers. Legt nur der Admin an. */
export interface Konto {
  id: string;
  erstellt: string;
  email: string;
  name: string;
  firma: string;
  passwortHash: string;
  /** Steigt bei jedem neuen Passwort; alte Sitzungen gelten dann nicht mehr. */
  version: number;
  /** IDs der Rundgänge (public/objekte/<id>), die zu diesem Konto gehören. */
  objekte: string[];
  letzteAnmeldung?: string;
}

/** Ohne Passwort-Hash, für Antworten und Seiten. */
export type KontoOhneHash = Omit<Konto, "passwortHash" | "version">;

/** Drei Stufen, die der Makler sieht; davor der Entwurf, solange er noch ausfüllt. */
export type Stand = "entwurf" | "eingereicht" | "in_arbeit" | "online";

export const STAND_TEXT: Record<Stand, string> = {
  entwurf: "Entwurf",
  eingereicht: "Eingereicht",
  in_arbeit: "In Arbeit",
  online: "Online",
};

export type DateiArt = "video" | "foto" | "logo" | "portrait" | "unterlage";

export interface Datei {
  id: string;
  art: DateiArt;
  /** Bei Fotos: ID des Raums im Formular. */
  raum?: string;
  /** Ursprünglicher Dateiname. */
  name: string;
  typ: string;
  /** Erwartete Größe in Bytes. */
  groesse: number;
  erstellt: string;
}

/** Hochgeladene Datei mit dem Stand des Uploads. */
export interface DateiStand extends Datei {
  empfangen: number;
}

export interface RaumEingabe {
  /** Feste ID im Formular (r-xxxx), wird in objekt.json zur lesbaren ID aus dem Namen. */
  id: string;
  name: string;
  geschoss: string;
  laenge: string;
  breite: string;
  deckenhoehe: string;
  satz: string;
  text: string;
  /** Stichworte, eins pro Zeile. */
  merkmale: string;
  /** Zeit im Video (mm:ss), ab der man im Raum ist, und wo man stehen bleibt. Optional. */
  videoAb: string;
  videoHalt: string;
}

export interface NebenraumEingabe {
  id: string;
  name: string;
  geschoss: string;
  laenge: string;
  breite: string;
}

export interface GeschossEingabe {
  id: string;
  name: string;
}

export interface WegEingabe {
  ziel: string;
  minuten: string;
  art: "fuss" | "rad" | "oepnv" | "auto";
}

/** Alles, was der Makler im Formular eingibt. Zahlen bleiben Text, bis objekt.json entsteht. */
export interface EinreichungDaten {
  titel: string;
  kurz: string;
  beschreibung: string;
  adresse: { strasse: string; plz: string; ort: string; stadtteil: string };
  angebot: {
    art: "kauf" | "miete";
    kaufpreis: string;
    hausgeld: string;
    kaltmiete: string;
    nebenkosten: string;
    heizkosten: string;
    kaution: string;
    provision: string;
  };
  eckdaten: {
    wohnflaeche: string;
    grundstueck: string;
    zimmer: string;
    baujahr: string;
    etage: string;
    bezug: string;
    heizung: string;
    energieKlasse: string;
    energieWert: string;
    energieArt: string;
    stellplatz: string;
  };
  /** Ein Punkt pro Zeile. */
  ausstattung: string;
  lage: { text: string; wege: WegEingabe[] };
  geschosse: GeschossEingabe[];
  raeume: RaumEingabe[];
  nebenraeume: NebenraumEingabe[];
  makler: { name: string; firma: string; telefon: string; email: string; website: string; akzent: string };
  onofficeNr: string;
  /** Nachricht an HomeView, landet nur in der Anleitung im ZIP. */
  hinweise: string;
}

export interface Einreichung {
  id: string;
  kontoId: string;
  anfrageId?: string;
  erstellt: string;
  geaendert: string;
  eingereicht?: string;
  stand: Stand;
  /** Vom Admin gesetzt, sobald der Rundgang online ist. */
  objektId?: string;
  link?: string;
  daten: EinreichungDaten;
  dateien: Datei[];
}

/** Größe eines Upload-Stücks. Klein genug für jede Plattform (Vercel erlaubt 4,5 MB je Anfrage). */
export const STUECK = 4 * 1024 * 1024;

export const kurzId = () => Math.random().toString(36).slice(2, 8);

export function leereDaten(vorgabe: Partial<{ titel: string; ort: string; art: "kauf" | "miete"; wohnflaeche: string; zimmer: string; makler: Partial<EinreichungDaten["makler"]> }> = {}): EinreichungDaten {
  return {
    titel: vorgabe.titel ?? "",
    kurz: "",
    beschreibung: "",
    adresse: { strasse: "", plz: "", ort: vorgabe.ort ?? "", stadtteil: "" },
    angebot: { art: vorgabe.art ?? "kauf", kaufpreis: "", hausgeld: "", kaltmiete: "", nebenkosten: "", heizkosten: "", kaution: "", provision: "" },
    eckdaten: {
      wohnflaeche: vorgabe.wohnflaeche ?? "", grundstueck: "", zimmer: vorgabe.zimmer ?? "", baujahr: "", etage: "", bezug: "",
      heizung: "", energieKlasse: "", energieWert: "", energieArt: "", stellplatz: "",
    },
    ausstattung: "",
    lage: { text: "", wege: [] },
    geschosse: [{ id: "g-" + kurzId(), name: "Erdgeschoss" }],
    raeume: [],
    nebenraeume: [],
    makler: { name: "", firma: "", telefon: "", email: "", website: "", akzent: "", ...vorgabe.makler },
    onofficeNr: "",
    hinweise: "",
  };
}

/** Text aus einem Zahlfeld lesen: "1.250,50" oder "1250.5" → 1250.5; leer oder unlesbar → undefined. */
export function zahlAus(text: string | undefined): number | undefined {
  if (!text) return undefined;
  let s = text.trim().replace(/\s|€|m²|qm|m$/gi, "");
  if (!s) return undefined;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** "1:23" oder "83" → 83 Sekunden. */
export function sekundenAus(text: string | undefined): number | undefined {
  if (!text?.trim()) return undefined;
  const t = text.trim().replace(",", ".");
  const m = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  const n = Number(t);
  return Number.isFinite(n) ? n : undefined;
}

/** Was vor dem Einreichen noch fehlt (leer = alles da). */
export function fehlendes(d: EinreichungDaten, dateien: DateiStand[]): string[] {
  const f: string[] = [];
  if (!d.titel.trim()) f.push("Titel des Objekts");
  if (!d.adresse.plz.trim() || !d.adresse.ort.trim()) f.push("Postleitzahl und Ort");
  if (d.angebot.art === "kauf" ? zahlAus(d.angebot.kaufpreis) === undefined : zahlAus(d.angebot.kaltmiete) === undefined)
    f.push(d.angebot.art === "kauf" ? "Kaufpreis" : "Kaltmiete");
  if (zahlAus(d.eckdaten.wohnflaeche) === undefined) f.push("Wohnfläche");
  if (zahlAus(d.eckdaten.zimmer) === undefined) f.push("Zimmerzahl");
  if (!d.geschosse.some((g) => g.name.trim())) f.push("mindestens ein Stockwerk");
  if (d.raeume.length === 0) f.push("mindestens ein Raum");
  d.raeume.forEach((r, i) => {
    const name = r.name.trim() || `Raum ${i + 1}`;
    if (!r.name.trim()) f.push(`Name von Raum ${i + 1}`);
    if (zahlAus(r.laenge) === undefined || zahlAus(r.breite) === undefined) f.push(`Maße von ${name}`);
    if (!d.geschosse.some((g) => g.id === r.geschoss)) f.push(`Stockwerk von ${name}`);
  });
  if (!d.makler.name.trim()) f.push("Ansprechpartner");
  const video = dateien.filter((x) => x.art === "video");
  if (video.length === 0) f.push("Video");
  if (dateien.some((x) => x.empfangen < x.groesse)) f.push("Uploads, die noch nicht fertig sind");
  return f;
}

// ---------- Eingaben von außen bereinigen ----------

const txt = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const formId = (v: unknown, praefix: string) => (typeof v === "string" && /^[a-z]-[a-z0-9]{1,12}$/.test(v) ? v : `${praefix}-${kurzId()}`);

/** Nimmt nur die bekannten Felder als Text mit Höchstlänge; alles andere fällt weg. */
export function bereinigeDaten(roh: unknown): EinreichungDaten {
  const d = obj(roh);
  const ad = obj(d.adresse), an = obj(d.angebot), ek = obj(d.eckdaten), la = obj(d.lage), mk = obj(d.makler);
  const lang = 6000;
  return {
    titel: txt(d.titel, 140),
    kurz: txt(d.kurz, 300),
    beschreibung: txt(d.beschreibung, lang),
    adresse: { strasse: txt(ad.strasse, 120), plz: txt(ad.plz, 10), ort: txt(ad.ort, 80), stadtteil: txt(ad.stadtteil, 80) },
    angebot: {
      art: an.art === "miete" ? "miete" : "kauf",
      kaufpreis: txt(an.kaufpreis, 20), hausgeld: txt(an.hausgeld, 20), kaltmiete: txt(an.kaltmiete, 20), nebenkosten: txt(an.nebenkosten, 20),
      heizkosten: txt(an.heizkosten, 20), kaution: txt(an.kaution, 20), provision: txt(an.provision, 200),
    },
    eckdaten: {
      wohnflaeche: txt(ek.wohnflaeche, 20), grundstueck: txt(ek.grundstueck, 20), zimmer: txt(ek.zimmer, 10), baujahr: txt(ek.baujahr, 10),
      etage: txt(ek.etage, 80), bezug: txt(ek.bezug, 80), heizung: txt(ek.heizung, 120), energieKlasse: txt(ek.energieKlasse, 4),
      energieWert: txt(ek.energieWert, 20), energieArt: txt(ek.energieArt, 80), stellplatz: txt(ek.stellplatz, 120),
    },
    ausstattung: txt(d.ausstattung, 3000),
    lage: {
      text: txt(la.text, 2000),
      wege: arr(la.wege, 12).map((w) => {
        const x = obj(w);
        const art = (["fuss", "rad", "oepnv", "auto"] as const).find((a) => a === x.art) ?? "fuss";
        return { ziel: txt(x.ziel, 120), minuten: txt(x.minuten, 6), art };
      }),
    },
    geschosse: arr(d.geschosse, 12).map((g) => { const x = obj(g); return { id: formId(x.id, "g"), name: txt(x.name, 60) }; }),
    raeume: arr(d.raeume, 40).map((r) => {
      const x = obj(r);
      return {
        id: formId(x.id, "r"), name: txt(x.name, 60), geschoss: txt(x.geschoss, 20), laenge: txt(x.laenge, 10), breite: txt(x.breite, 10),
        deckenhoehe: txt(x.deckenhoehe, 10), satz: txt(x.satz, 400), text: txt(x.text, 3000), merkmale: txt(x.merkmale, 1500),
        videoAb: txt(x.videoAb, 10), videoHalt: txt(x.videoHalt, 10),
      };
    }),
    nebenraeume: arr(d.nebenraeume, 20).map((n) => {
      const x = obj(n);
      return { id: formId(x.id, "n"), name: txt(x.name, 60), geschoss: txt(x.geschoss, 20), laenge: txt(x.laenge, 10), breite: txt(x.breite, 10) };
    }),
    makler: {
      name: txt(mk.name, 100), firma: txt(mk.firma, 120), telefon: txt(mk.telefon, 40), email: txt(mk.email, 160),
      website: txt(mk.website, 300), akzent: txt(mk.akzent, 7),
    },
    onofficeNr: txt(d.onofficeNr, 40),
    hinweise: txt(d.hinweise, 4000),
  };
}
