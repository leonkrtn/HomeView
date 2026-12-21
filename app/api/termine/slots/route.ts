import { termineAn, ausgeschaltet } from "@/lib/funktionen";
import { verfuegbareTermine } from "@/lib/termine/dienst";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!termineAn) return ausgeschaltet();
  const objekt = new URL(req.url).searchParams.get("objekt") ?? "";
  if (!/^[a-z0-9-]{1,80}$/.test(objekt)) return Response.json({ fehler: "objekt fehlt" }, { status: 400 });
  const v = await verfuegbareTermine(objekt);
  if (!v) return Response.json({ fehler: "Objekt unbekannt" }, { status: 404 });
  return Response.json(v, { headers: { "cache-control": "no-store" } });
}
