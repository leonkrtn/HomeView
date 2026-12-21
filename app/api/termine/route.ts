import { termineAn, ausgeschaltet } from "@/lib/funktionen";
import { bucheTermin, pruefeAnfrage } from "@/lib/termine/dienst";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!termineAn) return ausgeschaltet();
  const body = await req.json().catch(() => null);
  // Verstecktes Feld: von Bots ausgefüllt, von Menschen nie
  if (body && typeof body === "object" && (body as Record<string, unknown>).website) return Response.json({ ok: true, demo: true });
  const a = pruefeAnfrage(body);
  if (typeof a === "string") return Response.json({ ok: false, fehler: a }, { status: 400 });
  const r = await bucheTermin(a);
  if (!r.ok) return Response.json(r, { status: r.status });
  return Response.json(r, { status: 201 });
}
