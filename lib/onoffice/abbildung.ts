// Abbildung zwischen HomeView und onOffice, ohne Netz und ohne Datenbank (darum direkt testbar).
// Feldnamen wie im offiziellen WordPress-Plugin von onOffice (github.com/onOfficeGmbH/oo-wp-plugin).
import type { Aktion, Datensatz } from "./client";
import type { Objekt } from "../objekt";

export type Ereignis = "termin.angefragt" | "termin.bestaetigt" | "termin.abgesagt";

/** Was der Abgleich von einem Termin braucht (Teil von TerminZeile). */
export interface TerminDaten {
  start: string;
  ende: string;
  name: string;
  email: string;
  telefon: string | null;
  nachricht: string | null;
  objekt_titel: string;
}

/** "Anna Maria Beispiel" -> Vorname "Anna Maria", Name "Beispiel". Ein einzelnes Wort wird der Nachname. */
export function namenTeilen(voll: string) {
  const teile = voll.trim().split(/\s+/).filter(Boolean);
  if (teile.length <= 1) return { Vorname: "", Name: teile[0] ?? "" };
  return { Vorname: teile.slice(0, -1).join(" "), Name: teile.at(-1)! };
}

/**
 * Interessent anlegen. Mit Dublettenprüfung: Gibt es die Adresse schon, liefert onOffice deren ID
 * und überschreibt nichts (noOverrideByDuplicate).
 */
export function adresseAnlegen(t: Pick<TerminDaten, "name" | "email" | "telefon">): Aktion {
  const parameter: Record<string, unknown> = {
    ...namenTeilen(t.name),
    email: t.email,
    checkDuplicate: true,
    noOverrideByDuplicate: true,
  };
  if (t.telefon) parameter.phone = t.telefon;
  return { aktion: "anlegen", typ: "address", parameter };
}

/** Objekt in onOffice über die Datensatz-ID oder die externe Objektnummer finden. */
export function objektSuchen(ref: NonNullable<Objekt["onoffice"]>, felder: string[] = ["Id"]): Aktion | null {
  const filter = ref.id
    ? { Id: [{ op: "=", val: ref.id }] }
    : ref.objektnr
      ? { objektnr_extern: [{ op: "=", val: ref.objektnr }] }
      : null;
  if (!filter) return null;
  return { aktion: "lesen", typ: "estate", parameter: { data: felder, filter, listlimit: 1 } };
}

const TEXT: Record<Ereignis, string> = {
  "termin.angefragt": "Besichtigung angefragt",
  "termin.bestaetigt": "Besichtigung bestätigt",
  "termin.abgesagt": "Besichtigung abgesagt",
};

/** Notiz der Aktivität, z. B. "Besichtigung angefragt über HomeView: Di., 23.12.2026, 15:00 bis 16:00 Uhr …" */
export function notiz(ereignis: Ereignis, t: TerminDaten, zeitzone = "Europe/Berlin") {
  const tag = new Date(t.start).toLocaleDateString("de-DE", { timeZone: zeitzone, weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
  const uhr = (iso: string) => new Date(iso).toLocaleTimeString("de-DE", { timeZone: zeitzone, hour: "2-digit", minute: "2-digit" });
  const zeilen = [
    `${TEXT[ereignis]} über HomeView: ${tag}, ${uhr(t.start)} bis ${uhr(t.ende)} Uhr`,
    `Objekt: ${t.objekt_titel}`,
    `Kontakt: ${t.name}, ${t.email}${t.telefon ? `, ${t.telefon}` : ""}`,
  ];
  if (t.nachricht && ereignis === "termin.angefragt") zeilen.push(`Nachricht: ${t.nachricht}`);
  return zeilen.join("\n");
}

/** Aktivität (Agentslog) an Adresse und, falls bekannt, Objekt. Art und Typ sind je onOffice-Konto verschieden. */
export function aktivitaetAnlegen(a: { adresseId: number; objektId?: number | null; notiz: string; art?: string | null; typ?: string | null }): Aktion {
  const parameter: Record<string, unknown> = {
    addressids: [a.adresseId],
    actionkind: a.art || null,
    actiontype: a.typ || null,
    note: a.notiz,
  };
  if (a.objektId) parameter.estateid = a.objektId;
  return { aktion: "anlegen", typ: "agentslog", parameter };
}

// ---------- Objekt aus onOffice übernehmen (für tools/onoffice.ts) ----------

/** Felder eines Objekts in onOffice, die HomeView für die Startseite übernehmen kann. */
export const OBJEKT_FELDER = [
  "Id", "objektnr_extern", "objekttitel", "vermarktungsart",
  "strasse", "hausnummer", "plz", "ort", "regionaler_zusatz", "breitengrad", "laengengrad",
  "kaufpreis", "kaltmiete", "nebenkosten", "heizkosten", "kaution", "hausgeld",
  "wohnflaeche", "anzahl_zimmer", "baujahr",
  "objektbeschreibung", "lage", "ausstatt_beschr",
];

const zahl = (v: unknown) => {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) && n !== 0 ? n : undefined;
};
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const zweisprachig = (v: unknown) => ({ de: text(v) ?? "", en: "" });

/**
 * Grundgerüst einer objekt.json aus einem onOffice-Objekt: Titel, Adresse, Preise, Eckdaten, Texte, Lage.
 * Räume, Fotos, Video und englische Texte kommen danach von Hand dazu.
 */
export function objektAusOnOffice(d: Datensatz, id: string) {
  const e = d.elements;
  const miete = String(e.vermarktungsart ?? "").toLowerCase() === "miete";
  const strasse = [text(e.strasse), text(e.hausnummer)].filter(Boolean).join(" ") || undefined;
  return {
    id,
    onoffice: { id: Number(d.id) || undefined, objektnr: text(e.objektnr_extern) },
    titel: zweisprachig(e.objekttitel),
    kurz: { de: "", en: "" },
    beschreibung: zweisprachig(e.objektbeschreibung),
    adresse: { strasse, plz: text(e.plz) ?? "", ort: text(e.ort) ?? "", stadtteil: text(e.regionaler_zusatz) },
    angebot: miete
      ? { art: "miete", kaltmiete: zahl(e.kaltmiete) ?? 0, nebenkosten: zahl(e.nebenkosten), heizkosten: zahl(e.heizkosten), kaution: zahl(e.kaution) }
      : { art: "kauf", kaufpreis: zahl(e.kaufpreis) ?? 0, hausgeld: zahl(e.hausgeld) },
    eckdaten: { wohnflaeche: zahl(e.wohnflaeche) ?? 0, zimmer: zahl(e.anzahl_zimmer) ?? 0, baujahr: zahl(e.baujahr) },
    ausstattung: (text(e.ausstatt_beschr) ?? "")
      .split(/\r?\n|;|•/)
      .map((x) => x.replace(/^[-–*\s]+/, "").trim())
      .filter(Boolean)
      .map((x) => ({ de: x, en: "" })),
    geschosse: [{ id: "eg", name: { de: "Erdgeschoss", en: "Ground floor" } }],
    raeume: [],
    lage: { lat: zahl(e.breitengrad) ?? 0, lng: zahl(e.laengengrad) ?? 0, radius: 400, text: zweisprachig(e.lage), wege: [] },
  };
}
