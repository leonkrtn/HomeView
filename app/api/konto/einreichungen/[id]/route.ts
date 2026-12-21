import { alsMakler, eigeneEinreichung, aenderbar, nichtGefunden, gesperrt } from "@/lib/portal/wache";
import { aendereEinreichung, loescheEinreichung, dateienMitStand } from "@/lib/portal/daten";
import { bereinigeDaten } from "@/lib/portal/typen";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

type C = RouteContext<"/api/konto/einreichungen/[id]">;

export async function GET(req: Request, ctx: C) {
  const m = await alsMakler(req);
  if ("antwort" in m) return m.antwort;
  try {
    const e = await eigeneEinreichung(m.konto, (await ctx.params).id);
    if (!e) return nichtGefunden();
    const dateien = (await dateienMitStand(e)).map(({ crc: _c, ...d }) => d);
    return Response.json({ einreichung: { ...e, dateien } });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}

/** Formular speichern (zwischendurch automatisch). */
export async function PUT(req: Request, ctx: C) {
  const m = await alsMakler(req);
  if ("antwort" in m) return m.antwort;
  const text = await req.text();
  if (text.length > 300_000) return Response.json({ fehler: "Zu viel Text" }, { status: 413 });
  let roh: unknown;
  try { roh = JSON.parse(text); } catch { return Response.json({ fehler: "Ungültige Daten" }, { status: 400 }); }
  try {
    const e = await eigeneEinreichung(m.konto, (await ctx.params).id);
    if (!e) return nichtGefunden();
    if (!aenderbar(e)) return gesperrt();
    const daten = bereinigeDaten((roh as { daten?: unknown })?.daten);
    const neu = await aendereEinreichung(e.id, (x) => { x.daten = daten; });
    return Response.json({ ok: true, geaendert: neu?.geaendert });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}

/** Entwurf verwerfen. Eingereichte Projekte löscht nur der Admin. */
export async function DELETE(req: Request, ctx: C) {
  const m = await alsMakler(req);
  if ("antwort" in m) return m.antwort;
  try {
    const e = await eigeneEinreichung(m.konto, (await ctx.params).id);
    if (!e) return nichtGefunden();
    if (e.stand !== "entwurf") return gesperrt();
    await loescheEinreichung(e.id);
    return Response.json({ ok: true });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}
