import { alsMakler } from "@/lib/portal/wache";
import { legeEinreichungAn } from "@/lib/portal/daten";
import { leereDaten } from "@/lib/portal/typen";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

/** Neues Projekt anlegen. Mit Konto geht das direkt, ohne Anfrage. */
export async function POST(req: Request) {
  const m = await alsMakler(req);
  if ("antwort" in m) return m.antwort;
  try {
    const e = await legeEinreichungAn({
      kontoId: m.konto.id,
      daten: leereDaten({ makler: { name: m.konto.name, firma: m.konto.firma, email: m.konto.email } }),
    });
    return Response.json({ ok: true, id: e.id });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}
