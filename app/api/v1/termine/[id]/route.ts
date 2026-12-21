import { termineAn, ausgeschaltet } from "@/lib/funktionen";
import { maklerAusApiSchluessel, setzeStatus } from "@/lib/termine/dienst";

export const dynamic = "force-dynamic";

/** PATCH /api/v1/termine/<id>  { "status": "bestaetigt" | "abgesagt" } */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!termineAn) return ausgeschaltet();
  const m = await maklerAusApiSchluessel(req.headers.get("authorization"));
  if (!m) return Response.json({ fehler: "nicht berechtigt" }, { status: 401 });
  const { id } = await params;
  const { status } = (await req.json().catch(() => ({}))) as { status?: string };
  if (!status || !["angefragt", "bestaetigt", "abgesagt"].includes(status)) return Response.json({ fehler: "status ungültig" }, { status: 400 });
  const t = await setzeStatus(m.id, id, status as "angefragt" | "bestaetigt" | "abgesagt");
  if (!t) return Response.json({ fehler: "nicht gefunden" }, { status: 404 });
  return Response.json({ termin: t });
}
