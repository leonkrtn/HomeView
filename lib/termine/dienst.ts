// Terminlogik für die API-Routen. Mit Supabase dauerhaft gespeichert, ohne Supabase im Demo-Modus.
import { createHash } from "node:crypto";
import { ladeObjekt } from "@/lib/objekte";
import { t } from "@/lib/objekt";
import { freieSlots, STANDARD_REGELN, type Regel, type Zeitraum, type Tag } from "./slots";
import { supabaseAktiv, dienstClient, TERMIN_FELDER, type MaklerZeile, type TerminZeile } from "./supabase";
import { sendeWebhook } from "./webhook";
import { meldeAnOnOffice } from "@/lib/onoffice/abgleich";

export interface Verfuegbar {
  demo: boolean;
  zeitzone: string;
  dauer: number;
  tage: Tag[];
}

// Demo-Speicher: lebt nur so lange wie die Server-Instanz
const demoTermine: { objekt: string; start: number; ende: number }[] = [];

async function maklerZuObjekt(objektId: string) {
  const d = await ladeObjekt(objektId);
  if (!d) return null;
  if (!supabaseAktiv()) return { objekt: d.objekt, makler: null };
  const { data } = await dienstClient().from("makler").select("*").eq("slug", d.objekt.makler.id).maybeSingle();
  return { objekt: d.objekt, makler: (data as MaklerZeile | null) ?? null };
}

export async function verfuegbareTermine(objektId: string, jetzt = Date.now()): Promise<Verfuegbar | null> {
  const z = await maklerZuObjekt(objektId);
  if (!z) return null;
  const dauerObjekt = z.objekt.termine?.dauer;

  if (!z.makler) {
    // Demo oder Makler noch nicht in der Datenbank angelegt
    const e = { zeitzone: "Europe/Berlin", dauer: dauerObjekt ?? 30, puffer: 15, vorlaufStd: 12, tage: 12 };
    const belegt = demoTermine.filter((x) => x.objekt === objektId);
    return { demo: true, zeitzone: e.zeitzone, dauer: e.dauer, tage: freieSlots(STANDARD_REGELN, belegt, e, jetzt) };
  }

  const m = z.makler;
  const db = dienstClient();
  const bis = new Date(jetzt + (m.tage_voraus + 1) * 86_400_000).toISOString();
  const von = new Date(jetzt - 86_400_000).toISOString();
  const [regeln, termine, sperr, extern] = await Promise.all([
    db.from("verfuegbarkeit").select("wochentag, von, bis").eq("makler_id", m.id),
    db.from("termin").select("start, ende").eq("makler_id", m.id).neq("status", "abgesagt").gte("ende", von).lte("start", bis),
    db.from("sperrzeit").select("start, ende").eq("makler_id", m.id).gte("ende", von).lte("start", bis),
    db.from("belegt_extern").select("start, ende").eq("makler_id", m.id).gte("ende", von).lte("start", bis),
  ]);
  const belegt: Zeitraum[] = [...(termine.data ?? []), ...(sperr.data ?? []), ...(extern.data ?? [])].map((x) => ({
    start: Date.parse(x.start),
    ende: Date.parse(x.ende),
  }));
  const dauer = dauerObjekt ?? m.termin_dauer_min;
  const e = { zeitzone: m.zeitzone, dauer, puffer: m.puffer_min, vorlaufStd: m.vorlauf_std, tage: m.tage_voraus };
  return { demo: false, zeitzone: m.zeitzone, dauer, tage: freieSlots((regeln.data ?? []) as Regel[], belegt, e, jetzt) };
}

export interface Anfrage {
  objekt: string;
  start: string;
  name: string;
  email: string;
  telefon?: string;
  nachricht?: string;
  sprache: "de" | "en";
}

export function pruefeAnfrage(x: unknown): Anfrage | string {
  if (!x || typeof x !== "object") return "Ungültige Anfrage";
  const a = x as Record<string, unknown>;
  const text = (k: string, max: number, pflicht = true) => {
    const v = a[k];
    if (v === undefined || v === null || v === "") return pflicht ? null : undefined;
    if (typeof v !== "string" || v.trim().length > max) return null;
    return v.trim();
  };
  const objekt = text("objekt", 80), start = text("start", 40), name = text("name", 120), email = text("email", 200);
  const telefon = text("telefon", 40, false), nachricht = text("nachricht", 2000, false);
  if (!objekt || !start || !name || !email) return "Pflichtfelder fehlen";
  if (telefon === null || nachricht === null) return "Feld zu lang";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "E-Mail ungültig";
  if (Number.isNaN(Date.parse(start))) return "Zeit ungültig";
  const sprache = a.sprache === "en" ? "en" : "de";
  return { objekt, start: new Date(start).toISOString(), name, email, telefon, nachricht, sprache };
}

export async function bucheTermin(a: Anfrage): Promise<{ ok: true; demo: boolean; id?: string; absagen?: string } | { ok: false; fehler: string; status: number }> {
  const frei = await verfuegbareTermine(a.objekt);
  if (!frei) return { ok: false, fehler: "Objekt unbekannt", status: 404 };
  if (!frei.tage.some((d) => d.slots.includes(a.start))) return { ok: false, fehler: "Termin nicht mehr frei", status: 409 };
  const start = Date.parse(a.start), ende = start + frei.dauer * 60_000;

  if (frei.demo) {
    demoTermine.push({ objekt: a.objekt, start, ende });
    return { ok: true, demo: true };
  }

  const z = (await maklerZuObjekt(a.objekt))!;
  const m = z.makler!;
  const { data, error } = await dienstClient()
    .from("termin")
    .insert({
      makler_id: m.id,
      objekt_id: a.objekt,
      objekt_titel: t(z.objekt.titel, "de"),
      start: new Date(start).toISOString(),
      ende: new Date(ende).toISOString(),
      name: a.name,
      email: a.email,
      telefon: a.telefon ?? null,
      nachricht: a.nachricht ?? null,
      sprache: a.sprache,
    })
    .select(TERMIN_FELDER + ", storno_token")
    .single();
  if (error) {
    // 23P01 = Ausschlussbedingung verletzt: jemand war schneller
    if (error.code === "23P01") return { ok: false, fehler: "Termin nicht mehr frei", status: 409 };
    console.error("Termin speichern", error);
    return { ok: false, fehler: "Speichern fehlgeschlagen", status: 500 };
  }
  const { storno_token, ...termin } = data as unknown as TerminZeile & { storno_token: string };
  await Promise.all([
    sendeWebhook(m, "termin.angefragt", termin),
    meldeAnOnOffice(m, "termin.angefragt", termin, z.objekt),
  ]);
  return { ok: true, demo: false, id: termin.id, absagen: storno_token };
}

export async function setzeStatus(maklerId: string, terminId: string, status: TerminZeile["status"]) {
  const db = dienstClient();
  const { data, error } = await db
    .from("termin")
    .update({ status })
    .eq("id", terminId)
    .eq("makler_id", maklerId)
    .select(TERMIN_FELDER)
    .maybeSingle();
  if (error || !data) return null;
  const { data: m } = await db.from("makler").select("id, zeitzone, webhook_url, webhook_secret").eq("id", maklerId).single();
  const termin = data as TerminZeile;
  const ereignis = status === "abgesagt" ? "termin.abgesagt" : status === "bestaetigt" ? "termin.bestaetigt" : "termin.angefragt";
  if (m) {
    const objekt = (await ladeObjekt(termin.objekt_id))?.objekt ?? null;
    await Promise.all([sendeWebhook(m, ereignis, termin), meldeAnOnOffice(m, ereignis, termin, objekt)]);
  }
  return termin;
}

export async function storniere(token: string) {
  const db = dienstClient();
  const { data } = await db.from("termin").select("id, makler_id, status").eq("storno_token", token).maybeSingle();
  if (!data || data.status === "abgesagt") return !!data;
  return !!(await setzeStatus(data.makler_id, data.id, "abgesagt"));
}

/** Makler über API-Schlüssel finden (Authorization: Bearer tk_...). */
export async function maklerAusApiSchluessel(kopf: string | null) {
  const schluessel = kopf?.match(/^Bearer\s+(tk_[a-f0-9]{48})$/)?.[1];
  if (!schluessel || !supabaseAktiv()) return null;
  const hash = createHash("sha256").update(schluessel).digest("hex");
  const { data } = await dienstClient().from("makler").select("*").eq("api_key_hash", hash).maybeSingle();
  return data as MaklerZeile | null;
}
