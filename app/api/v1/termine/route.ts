import { termineAn, ausgeschaltet } from "@/lib/funktionen";
import { maklerAusApiSchluessel } from "@/lib/termine/dienst";
import { dienstClient, TERMIN_FELDER } from "@/lib/termine/supabase";

export const dynamic = "force-dynamic";

/**
 * REST-Schnittstelle für CRM-Systeme.
 *   GET /api/v1/termine?seit=2026-01-01T00:00:00Z&status=angefragt
 *   Authorization: Bearer tk_...   (in der Verwaltung erzeugt)
 */
export async function GET(req: Request) {
  if (!termineAn) return ausgeschaltet();
  const m = await maklerAusApiSchluessel(req.headers.get("authorization"));
  if (!m) return Response.json({ fehler: "nicht berechtigt" }, { status: 401 });
  const p = new URL(req.url).searchParams;
  let q = dienstClient().from("termin").select(TERMIN_FELDER).eq("makler_id", m.id).order("start");
  const seit = p.get("seit");
  if (seit && !Number.isNaN(Date.parse(seit))) q = q.gte("start", new Date(seit).toISOString());
  const status = p.get("status");
  if (status && ["angefragt", "bestaetigt", "abgesagt"].includes(status)) q = q.eq("status", status);
  const { data, error } = await q.limit(500);
  if (error) return Response.json({ fehler: "Abfrage fehlgeschlagen" }, { status: 500 });
  return Response.json({ termine: data });
}
