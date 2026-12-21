import { alsMakler, eigeneEinreichung, nichtGefunden, gesperrt } from "@/lib/portal/wache";
import { aendereEinreichung, dateienMitStand } from "@/lib/portal/daten";
import { fehlendes } from "@/lib/portal/typen";
import { benachrichtige } from "@/lib/benachrichtigung";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

/** Projekt einreichen: prüft, ob alles da ist, und setzt den Stand auf „Eingereicht“. */
export async function POST(req: Request, ctx: RouteContext<"/api/konto/einreichungen/[id]/einreichen">) {
  const m = await alsMakler(req);
  if ("antwort" in m) return m.antwort;
  try {
    const e = await eigeneEinreichung(m.konto, (await ctx.params).id);
    if (!e) return nichtGefunden();
    if (e.stand !== "entwurf" && e.stand !== "eingereicht") return gesperrt();
    const fehlt = fehlendes(e.daten, await dateienMitStand(e));
    if (fehlt.length) return Response.json({ fehler: "Es fehlt noch etwas", fehlt }, { status: 400 });
    const erstes = e.stand === "entwurf";
    const neu = await aendereEinreichung(e.id, (x) => { x.stand = "eingereicht"; x.eingereicht = new Date().toISOString(); });
    if (erstes) await benachrichtige(`Neues Projekt eingereicht: ${e.daten.titel}`, `${m.konto.name} (${m.konto.firma}) hat „${e.daten.titel}“ eingereicht. Das ZIP liegt in der Admin-Verwaltung.`);
    return Response.json({ ok: true, einreichung: neu });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}
