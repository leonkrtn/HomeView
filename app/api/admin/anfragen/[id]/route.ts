import { alsAdmin, nichtGefunden } from "@/lib/portal/wache";
import { anfrage, aendereAnfrage, loescheAnfrage, kontoMitMail, legeKontoAn, legeEinreichungAn } from "@/lib/portal/daten";
import { leereDaten } from "@/lib/portal/typen";
import { hashePasswort, neuesPasswort } from "@/lib/zugang";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

/**
 * Anfrage bearbeiten.
 *   { aktion: "annehmen" }  legt ein Konto an (falls es für die E-Mail noch keins gibt) und darin
 *                           ein Projekt mit den Angaben aus der Anfrage. Ein neues Passwort kommt
 *                           genau einmal zurück, der Admin gibt es dem Makler weiter.
 *   { aktion: "ablehnen" } | { aktion: "neu" } | { aktion: "loeschen" }
 */
export async function POST(req: Request, ctx: RouteContext<"/api/admin/anfragen/[id]">) {
  const nein = await alsAdmin(req);
  if (nein) return nein;
  const { id } = await ctx.params;
  const { aktion } = (await req.json().catch(() => ({}))) as { aktion?: string };
  try {
    const a = await anfrage(id);
    if (!a) return nichtGefunden();
    if (aktion === "loeschen") {
      await loescheAnfrage(id);
      return Response.json({ ok: true });
    }
    if (aktion === "ablehnen" || aktion === "neu") {
      await aendereAnfrage(id, (x) => { x.stand = aktion === "ablehnen" ? "abgelehnt" : "neu"; });
      return Response.json({ ok: true });
    }
    if (aktion !== "annehmen") return Response.json({ fehler: "Unbekannte Aktion" }, { status: 400 });

    let k = await kontoMitMail(a.email);
    let passwort: string | null = null;
    if (!k) {
      passwort = neuesPasswort();
      k = await legeKontoAn({ email: a.email, name: a.name, firma: a.firma, passwortHash: await hashePasswort(passwort) });
    }
    let einreichungId = a.einreichungId;
    if (!einreichungId) {
      const art = a.objekt.art || "kauf";
      const e = await legeEinreichungAn({
        kontoId: k.id,
        anfrageId: a.id,
        daten: leereDaten({
          titel: "",
          ort: a.objekt.ort,
          art,
          wohnflaeche: a.objekt.wohnflaeche,
          zimmer: a.objekt.zimmer,
          makler: { name: a.name, firma: a.firma, telefon: a.telefon, email: a.email, website: a.website },
        }),
      });
      einreichungId = e.id;
    }
    await aendereAnfrage(id, (x) => { x.stand = "angenommen"; x.kontoId = k.id; x.einreichungId = einreichungId; });
    return Response.json({ ok: true, konto: { id: k.id, email: k.email }, passwort });
  } catch (e) {
    return speicherNichtBereit(e);
  }
}
