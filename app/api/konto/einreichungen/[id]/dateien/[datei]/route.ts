import { alsMakler, eigeneEinreichung, aenderbar, nichtGefunden, gesperrt } from "@/lib/portal/wache";
import { haengeStueckAn, fortschritt, entferneDatei, dateiInhalt } from "@/lib/portal/daten";
import { speicherNichtBereit } from "@/lib/speicher";
import { STUECK } from "@/lib/portal/typen";

export const dynamic = "force-dynamic";

type C = RouteContext<"/api/konto/einreichungen/[id]/dateien/[datei]">;

async function finde(req: Request, ctx: C) {
  const m = await alsMakler(req);
  if ("antwort" in m) return { antwort: m.antwort };
  const { id, datei } = await ctx.params;
  const e = await eigeneEinreichung(m.konto, id);
  const d = e?.dateien.find((x) => x.id === datei);
  if (!e || !d) return { antwort: nichtGefunden() };
  return { e, d };
}

/** Stand des Uploads (zum Fortsetzen), mit ?ansehen=1 der Inhalt (Vorschau im Formular). */
export async function GET(req: Request, ctx: C) {
  try {
    const f = await finde(req, ctx);
    if ("antwort" in f) return f.antwort;
    if (new URL(req.url).searchParams.has("ansehen")) {
      const p = await fortschritt(f.e.id, f.d.id);
      const strom = p && p.empfangen === f.d.groesse ? await dateiInhalt(f.e.id, f.d.id) : null;
      if (!strom || !/^image\/(jpeg|png|webp|avif|gif)$/.test(f.d.typ)) return new Response(null, { status: 404 });
      return new Response(strom, { headers: { "Content-Type": f.d.typ, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
    }
    const p = await fortschritt(f.e.id, f.d.id);
    return Response.json({ empfangen: p?.empfangen ?? 0, groesse: f.d.groesse });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}

/** Ein Stück anhängen. Header X-Versatz: Byte, an dem das Stück beginnt. */
export async function PUT(req: Request, ctx: C) {
  try {
    const f = await finde(req, ctx);
    if ("antwort" in f) return f.antwort;
    if (!aenderbar(f.e)) return gesperrt();
    const versatz = Number(req.headers.get("x-versatz"));
    if (!Number.isInteger(versatz) || versatz < 0) return Response.json({ fehler: "X-Versatz fehlt" }, { status: 400 });
    const laenge = Number(req.headers.get("content-length") ?? 0);
    if (laenge > STUECK) return Response.json({ fehler: "Stück zu groß" }, { status: 413 });
    const stueck = new Uint8Array(await req.arrayBuffer());
    if (stueck.byteLength === 0 || stueck.byteLength > STUECK) return Response.json({ fehler: "Stück leer oder zu groß" }, { status: 400 });
    const r = await haengeStueckAn(f.e.id, f.d, versatz, stueck);
    if (!r.ok) return Response.json({ fehler: r.zuGross ? "Mehr Daten als angemeldet" : "Versatz stimmt nicht", empfangen: r.empfangen }, { status: 409 });
    return Response.json({ empfangen: r.empfangen, fertig: r.empfangen === f.d.groesse });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}

export async function DELETE(req: Request, ctx: C) {
  try {
    const f = await finde(req, ctx);
    if ("antwort" in f) return f.antwort;
    if (!aenderbar(f.e)) return gesperrt();
    await entferneDatei(f.e.id, f.d.id);
    return Response.json({ ok: true });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}
