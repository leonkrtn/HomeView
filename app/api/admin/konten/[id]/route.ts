import { alsAdmin, nichtGefunden } from "@/lib/portal/wache";
import { aendereKonto, loescheKonto, konto } from "@/lib/portal/daten";
import { hashePasswort, neuesPasswort } from "@/lib/zugang";
import { objektIds } from "@/lib/objekte";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

/**
 *   { aktion: "passwort" }                 neues Startpasswort (meldet den Makler überall ab)
 *   { aktion: "objekte", objekte: [...] }  Rundgänge zuordnen, die er in seinem Konto sieht
 *   { aktion: "loeschen" }                 Konto löschen (Projekte bleiben beim Admin sichtbar)
 */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/konten/[id]">) {
  const nein = await alsAdmin(req);
  if (nein) return nein;
  const { id } = await ctx.params;
  const x = (await req.json().catch(() => ({}))) as { aktion?: string; objekte?: unknown };
  try {
    if (!(await konto(id))) return nichtGefunden();
    if (x.aktion === "loeschen") {
      await loescheKonto(id);
      return Response.json({ ok: true });
    }
    if (x.aktion === "passwort") {
      const passwort = neuesPasswort();
      const hash = await hashePasswort(passwort);
      await aendereKonto(id, (k) => { k.passwortHash = hash; k.version += 1; });
      return Response.json({ ok: true, passwort });
    }
    if (x.aktion === "objekte") {
      const bekannt = new Set(await objektIds());
      const liste = Array.isArray(x.objekte) ? x.objekte.filter((o): o is string => typeof o === "string" && bekannt.has(o)) : [];
      await aendereKonto(id, (k) => { k.objekte = [...new Set(liste)]; });
      return Response.json({ ok: true, objekte: liste });
    }
    return Response.json({ fehler: "Unbekannte Aktion" }, { status: 400 });
  } catch (e) {
    return speicherNichtBereit(e);
  }
}
