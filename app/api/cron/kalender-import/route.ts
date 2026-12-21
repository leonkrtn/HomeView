import { termineAn, ausgeschaltet } from "@/lib/funktionen";
import { dienstClient, supabaseAktiv } from "@/lib/termine/supabase";
import { belegteZeiten } from "@/lib/termine/ical";
import { lokalZuUtc } from "@/lib/termine/zeit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Holt die belegten Zeiten aus den externen Kalendern aller Makler (ICS-Adresse aus Google, Outlook, Apple).
 * Läuft per Vercel Cron (vercel.json) und ist mit CRON_SECRET geschützt.
 */
export async function GET(req: Request) {
  if (!termineAn) return ausgeschaltet();
  const geheim = process.env.CRON_SECRET;
  if (!geheim || req.headers.get("authorization") !== `Bearer ${geheim}`) return new Response("nicht berechtigt", { status: 401 });
  if (!supabaseAktiv()) return Response.json({ ok: true, demo: true });
  const db = dienstClient();
  const { data: liste } = await db.from("makler").select("id, zeitzone, ics_import_url").not("ics_import_url", "is", null);
  const ergebnis: Record<string, number | string> = {};
  for (const m of liste ?? []) {
    try {
      const r = await fetch(m.ics_import_url!, { signal: AbortSignal.timeout(10_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const zeiten = belegteZeiten(await r.text(), m.zeitzone, lokalZuUtc).filter(
        (z) => z.ende > Date.now() - 86_400_000 && z.start < Date.now() + 90 * 86_400_000
      );
      await db.from("belegt_extern").delete().eq("makler_id", m.id);
      if (zeiten.length) {
        await db.from("belegt_extern").insert(
          zeiten.map((z) => ({ makler_id: m.id, start: new Date(z.start).toISOString(), ende: new Date(z.ende).toISOString() }))
        );
      }
      await db.from("makler").update({ ics_import_stand: new Date().toISOString() }).eq("id", m.id);
      ergebnis[m.id] = zeiten.length;
    } catch (e) {
      ergebnis[m.id] = String(e);
    }
  }
  return Response.json({ ok: true, ergebnis });
}
