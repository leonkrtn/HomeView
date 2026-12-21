import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const OEFFENTLICH = process.env.NEXT_PUBLIC_SUPABASE_KEY;
const GEHEIM = process.env.SUPABASE_SECRET_KEY;

/** Supabase ist eingerichtet, wenn URL und geheimer Schlüssel gesetzt sind. Sonst läuft der Demo-Modus. */
export const supabaseAktiv = () => !!(URL && GEHEIM);

let dienst: SupabaseClient | null = null;
/** Server-Client mit dem geheimen Schlüssel (umgeht die Zugriffsregeln, nur auf dem Server verwenden). */
export function dienstClient() {
  if (!URL || !GEHEIM) throw new Error("Supabase nicht eingerichtet");
  dienst ??= createClient(URL, GEHEIM, { auth: { persistSession: false, autoRefreshToken: false } });
  return dienst;
}

/** Prüft das Zugriffstoken eines angemeldeten Maklers und liefert seinen Makler-Eintrag. */
export async function maklerAusToken(token: string | null) {
  if (!token || !URL || !OEFFENTLICH) return null;
  const c = createClient(URL, OEFFENTLICH, { auth: { persistSession: false } });
  const { data, error } = await c.auth.getUser(token);
  if (error || !data.user) return null;
  const { data: m } = await dienstClient().from("makler").select("*").eq("user_id", data.user.id).maybeSingle();
  return m as MaklerZeile | null;
}

export interface MaklerZeile {
  id: string;
  slug: string;
  name: string;
  email: string;
  firma: string | null;
  zeitzone: string;
  termin_dauer_min: number;
  puffer_min: number;
  vorlauf_std: number;
  tage_voraus: number;
  feed_token: string;
  api_key_hash: string | null;
  webhook_url: string | null;
  webhook_secret: string;
  ics_import_url: string | null;
}

export interface TerminZeile {
  id: string;
  makler_id: string;
  objekt_id: string;
  objekt_titel: string;
  start: string;
  ende: string;
  status: "angefragt" | "bestaetigt" | "abgesagt";
  name: string;
  email: string;
  telefon: string | null;
  nachricht: string | null;
  sprache: "de" | "en";
  erstellt: string;
  geaendert: string;
}

export const TERMIN_FELDER = "id, makler_id, objekt_id, objekt_titel, start, ende, status, name, email, telefon, nachricht, sprache, erstellt, geaendert";
