import { alsAdmin, nichtGefunden } from "@/lib/portal/wache";
import { aendereEinreichung, loescheEinreichung, einreichung, aendereKonto } from "@/lib/portal/daten";
import type { Stand } from "@/lib/portal/typen";
import { objektIds } from "@/lib/objekte";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

const STAENDE: Stand[] = ["entwurf", "eingereicht", "in_arbeit", "online"];

/**
 *   { stand: "in_arbeit" }                     Stand setzen
 *   { stand: "online", objektId: "<id>" }      online: Rundgang zuordnen, der Makler sieht den Link
 *   { aktion: "loeschen" }                     Projekt samt Dateien löschen
 */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/einreichungen/[id]">) {
  const nein = await alsAdmin(req);
  if (nein) return nein;
  const { id } = await ctx.params;
  const x = (await req.json().catch(() => ({}))) as { stand?: string; objektId?: unknown; aktion?: string };
  try {
    const e = await einreichung(id);
    if (!e) return nichtGefunden();
    if (x.aktion === "loeschen") {
      await loescheEinreichung(id);
      return Response.json({ ok: true });
    }
    const stand = STAENDE.find((s) => s === x.stand);
    if (!stand) return Response.json({ fehler: "Unbekannter Stand" }, { status: 400 });
    let objektId: string | undefined;
    if (stand === "online") {
      objektId = typeof x.objektId === "string" ? x.objektId.trim() : "";
      if (!(await objektIds()).includes(objektId))
        return Response.json({ fehler: `Rundgang "${objektId}" gibt es (noch) nicht. Erst veröffentlichen, dann auf Online setzen.` }, { status: 400 });
    }
    const neu = await aendereEinreichung(id, (y) => {
      y.stand = stand;
      if (objektId) { y.objektId = objektId; y.link = `/de/${objektId}`; }
    });
    // Online: Rundgang auch dem Konto zuordnen, damit Link und Zahlen dort erscheinen
    if (objektId) await aendereKonto(e.kontoId, (k) => { if (!k.objekte.includes(objektId!)) k.objekte.push(objektId!); });
    return Response.json({ ok: true, einreichung: neu });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}
