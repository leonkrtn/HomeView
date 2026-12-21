import { termineAn, ausgeschaltet } from "@/lib/funktionen";
import { setzeStatus } from "@/lib/termine/dienst";
import { maklerAusToken } from "@/lib/termine/supabase";

export const dynamic = "force-dynamic";

/** Statusänderung aus der Verwaltung (mit dem Anmelde-Token des Maklers), löst den Webhook aus. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!termineAn) return ausgeschaltet();
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/, "") ?? null;
  const m = await maklerAusToken(token);
  if (!m) return Response.json({ fehler: "nicht angemeldet" }, { status: 401 });
  const { id } = await params;
  const { status } = (await req.json().catch(() => ({}))) as { status?: string };
  if (!status || !["angefragt", "bestaetigt", "abgesagt"].includes(status)) return Response.json({ fehler: "status ungültig" }, { status: 400 });
  const t = await setzeStatus(m.id, id, status as "angefragt" | "bestaetigt" | "abgesagt");
  if (!t) return Response.json({ fehler: "nicht gefunden" }, { status: 404 });
  return Response.json({ termin: t });
}
