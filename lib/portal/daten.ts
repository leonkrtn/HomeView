// Lesen und Schreiben von Anfragen, Konten und Einreichungen über den austauschbaren Speicher.
// Nur auf dem Server verwenden.
//
// Ablage:
//   anfragen/<id>.json
//   konten/<id>.json
//   einreichungen/<id>/einreichung.json
//   einreichungen/<id>/dateien/<datei>.bin    Inhalt (wächst in Stücken; Größe und CRC führt der Speicher)
import { randomBytes } from "node:crypto";
import { speicher } from "@/lib/speicher";
import type { Anfrage, Konto, KontoOhneHash, Einreichung, Datei, DateiStand } from "./typen";

const neueId = (praefix: "a" | "k" | "e" | "d") => `${praefix}-${randomBytes(6).toString("hex")}`;
const ID = { a: /^a-[0-9a-f]{12}$/, k: /^k-[0-9a-f]{12}$/, e: /^e-[0-9a-f]{12}$/, d: /^d-[0-9a-f]{12}$/ };
export const gueltigeId = (art: keyof typeof ID, id: string | undefined | null): id is string => !!id && ID[art].test(id);
const jetzt = () => new Date().toISOString();

// Nur für das Anlegen von Konten (eine E-Mail, ein Konto); macht nur der Admin.
const sperren = new Map<string, Promise<unknown>>();
async function mitSperre<T>(schluessel: string, fn: () => Promise<T>): Promise<T> {
  const davor = sperren.get(schluessel) ?? Promise.resolve();
  const lauf = davor.then(fn, fn);
  const ende = lauf.catch(() => {});
  sperren.set(schluessel, ende);
  try {
    return await lauf;
  } finally {
    if (sperren.get(schluessel) === ende) sperren.delete(schluessel);
  }
}

async function alle<T>(ordner: string, datei?: string): Promise<T[]> {
  const sp = speicher();
  const schluessel = datei ? (await sp.ordner(ordner)).map((o) => `${o}/${datei}`) : (await sp.liste(ordner)).filter((s) => s.endsWith(".json"));
  const liste = await Promise.all(schluessel.map((s) => sp.liesJson<T>(s)));
  return liste.filter((x): x is Awaited<T> => !!x) as T[];
}

const neuesteZuerst = <T extends { erstellt: string }>(a: T, b: T) => b.erstellt.localeCompare(a.erstellt);

// ---------- Anfragen ----------

export async function legeAnfrageAn(a: Omit<Anfrage, "id" | "erstellt" | "stand">) {
  const anfrage: Anfrage = { ...a, id: neueId("a"), erstellt: jetzt(), stand: "neu" };
  await speicher().schreibeJson(`anfragen/${anfrage.id}.json`, anfrage);
  return anfrage;
}
export const anfragen = async () => (await alle<Anfrage>("anfragen")).sort(neuesteZuerst);
export const anfrage = (id: string) => (gueltigeId("a", id) ? speicher().liesJson<Anfrage>(`anfragen/${id}.json`) : Promise.resolve(null));
/** Dokument ändern; gleichzeitige Änderungen gehen nicht verloren (Speicher.aendereJson). */
function aendere<T>(schluessel: string, fn: (x: T) => T | void, vorher?: (x: T) => void) {
  return speicher().aendereJson<T>(schluessel, (alt) => {
    if (!alt) return null;
    const neu = fn(alt) ?? alt;
    vorher?.(neu);
    return neu;
  });
}

export function aendereAnfrage(id: string, fn: (a: Anfrage) => Anfrage | void) {
  return gueltigeId("a", id) ? aendere<Anfrage>(`anfragen/${id}.json`, fn) : Promise.resolve(null);
}
export const loescheAnfrage = (id: string) => (gueltigeId("a", id) ? speicher().loesche(`anfragen/${id}.json`) : Promise.resolve());

// ---------- Konten ----------

export const ohneHash = ({ passwortHash: _h, version: _v, ...k }: Konto): KontoOhneHash => k;
export const konten = async () => (await alle<Konto>("konten")).sort(neuesteZuerst);
export const konto = (id: string) => (gueltigeId("k", id) ? speicher().liesJson<Konto>(`konten/${id}.json`) : Promise.resolve(null));
export async function kontoMitMail(email: string) {
  const e = email.trim().toLowerCase();
  return (await konten()).find((k) => k.email.toLowerCase() === e) ?? null;
}
export async function legeKontoAn(k: { email: string; name: string; firma: string; passwortHash: string; objekte?: string[] }) {
  return mitSperre("konten", async () => {
    if (await kontoMitMail(k.email)) throw new Error("Für diese E-Mail gibt es schon ein Konto");
    const neu: Konto = { id: neueId("k"), erstellt: jetzt(), email: k.email.trim(), name: k.name.trim(), firma: k.firma.trim(), passwortHash: k.passwortHash, version: 1, objekte: k.objekte ?? [] };
    await speicher().schreibeJson(`konten/${neu.id}.json`, neu);
    return neu;
  });
}
export function aendereKonto(id: string, fn: (k: Konto) => Konto | void) {
  return gueltigeId("k", id) ? aendere<Konto>(`konten/${id}.json`, fn) : Promise.resolve(null);
}
export const loescheKonto = (id: string) => (gueltigeId("k", id) ? speicher().loesche(`konten/${id}.json`) : Promise.resolve());

// ---------- Einreichungen ----------

const pfadE = (id: string) => `einreichungen/${id}/einreichung.json`;
export const einreichungen = async () => (await alle<Einreichung>("einreichungen", "einreichung.json")).sort(neuesteZuerst);
export const einreichungenVon = async (kontoId: string) => (await einreichungen()).filter((e) => e.kontoId === kontoId);
export const einreichung = (id: string) => (gueltigeId("e", id) ? speicher().liesJson<Einreichung>(pfadE(id)) : Promise.resolve(null));

export async function legeEinreichungAn(e: Pick<Einreichung, "kontoId" | "anfrageId" | "daten">) {
  const neu: Einreichung = { ...e, id: neueId("e"), erstellt: jetzt(), geaendert: jetzt(), stand: "entwurf", dateien: [] };
  await speicher().schreibeJson(pfadE(neu.id), neu);
  return neu;
}
export function aendereEinreichung(id: string, fn: (e: Einreichung) => Einreichung | void) {
  return gueltigeId("e", id) ? aendere<Einreichung>(pfadE(id), fn, (x) => { x.geaendert = jetzt(); }) : Promise.resolve(null);
}
export const loescheEinreichung = (id: string) => (gueltigeId("e", id) ? speicher().loesche(`einreichungen/${id}`) : Promise.resolve());

// ---------- Dateien einer Einreichung ----------

const pfadD = (e: string, d: string) => `einreichungen/${e}/dateien/${d}.bin`;

export async function meldeDateiAn(eId: string, d: Omit<Datei, "id" | "erstellt">) {
  const datei: Datei = { ...d, id: neueId("d"), erstellt: jetzt() };
  let ersetzt: Datei[] = [];
  const e = await aendereEinreichung(eId, (x) => {
    // Video, Logo und Porträt gibt es nur einmal: ein neues ersetzt das alte
    ersetzt = d.art === "video" || d.art === "logo" || d.art === "portrait" ? x.dateien.filter((y) => y.art === d.art) : [];
    x.dateien = x.dateien.filter((y) => !ersetzt.includes(y));
    x.dateien.push(datei);
  });
  if (!e) return null;
  // Nur genau die ersetzten Dateien wegräumen, nie den ganzen Ordner abgleichen (parallele Uploads)
  for (const y of ersetzt) await speicher().loesche(pfadD(eId, y.id));
  return datei;
}

/** Wie viel von einer Datei da ist, und der CRC32 bis dahin. */
export async function fortschritt(eId: string, dId: string) {
  const st = await speicher().stand(pfadD(eId, dId));
  return { empfangen: st?.groesse ?? 0, crc: st?.crc ?? 0 };
}

/**
 * Ein Stück einer Datei anhängen. `versatz` muss genau der bisher empfangenen Menge entsprechen;
 * so lässt sich ein abgebrochener Upload fortsetzen, und nichts wird doppelt angehängt.
 */
export async function haengeStueckAn(eId: string, d: Datei, versatz: number, stueck: Uint8Array) {
  const f = await fortschritt(eId, d.id);
  if (versatz !== f.empfangen) return { ok: false as const, empfangen: f.empfangen };
  if (f.empfangen + stueck.byteLength > d.groesse) return { ok: false as const, empfangen: f.empfangen, zuGross: true };
  const r = await speicher().haengeAn(pfadD(eId, d.id), stueck, versatz);
  return r.ok ? { ok: true as const, empfangen: r.groesse } : { ok: false as const, empfangen: r.groesse };
}

export async function entferneDatei(eId: string, dId: string) {
  await aendereEinreichung(eId, (x) => { x.dateien = x.dateien.filter((y) => y.id !== dId); });
  await speicher().loesche(pfadD(eId, dId));
}

export async function dateienMitStand(e: Einreichung): Promise<(DateiStand & { crc: number })[]> {
  return Promise.all(e.dateien.map(async (d) => ({ ...d, ...(await fortschritt(e.id, d.id)) })));
}

export const dateiInhalt = (eId: string, dId: string) => speicher().lies(pfadD(eId, dId));
