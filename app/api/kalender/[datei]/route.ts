import { termineAn, ausgeschaltet } from "@/lib/funktionen";
import { dienstClient, supabaseAktiv, TERMIN_FELDER, type TerminZeile } from "@/lib/termine/supabase";
import { kalenderFeed } from "@/lib/termine/ical";

export const dynamic = "force-dynamic";

/**
 * Abo-Kalender eines Maklers: /api/kalender/<feed_token>.ics
 * In Google Kalender ("Per URL hinzufügen"), Outlook ("Kalender abonnieren") und Apple Kalender eintragen.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ datei: string }> }) {
  if (!termineAn) return ausgeschaltet();
  const { datei } = await params;
  const token = datei.replace(/\.ics$/, "");
  if (!supabaseAktiv() || !/^[a-f0-9]{36}$/.test(token)) return new Response("nicht gefunden", { status: 404 });
  const db = dienstClient();
  const { data: m } = await db.from("makler").select("id, name").eq("feed_token", token).maybeSingle();
  if (!m) return new Response("nicht gefunden", { status: 404 });
  const seit = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data } = await db.from("termin").select(TERMIN_FELDER).eq("makler_id", m.id).gte("start", seit).order("start");
  return new Response(kalenderFeed(m.name, (data ?? []) as TerminZeile[]), {
    headers: { "content-type": "text/calendar; charset=utf-8", "cache-control": "private, max-age=300" },
  });
}
