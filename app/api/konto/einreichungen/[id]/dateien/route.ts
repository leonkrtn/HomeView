import { alsMakler, eigeneEinreichung, aenderbar, nichtGefunden, gesperrt } from "@/lib/portal/wache";
import { meldeDateiAn } from "@/lib/portal/daten";
import type { DateiArt } from "@/lib/portal/typen";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

const ARTEN: DateiArt[] = ["video", "foto", "logo", "portrait", "unterlage"];
const MB = 1024 * 1024;
/** Höchstgröße je Art. Das Video darf groß sein (4K), wird in Stücken hochgeladen. */
const GRENZE: Record<DateiArt, number> = { video: 20 * 1024 * MB, foto: 60 * MB, logo: 10 * MB, portrait: 20 * MB, unterlage: 100 * MB };
const TYPEN: Record<DateiArt, RegExp> = {
  video: /^video\//,
  foto: /^image\//,
  logo: /^image\//,
  portrait: /^image\//,
  unterlage: /^(image\/|application\/pdf$)/,
};

/** Datei anmelden, bevor ihre Stücke kommen. Antwort: ID für den Upload. */
export async function POST(req: Request, ctx: RouteContext<"/api/konto/einreichungen/[id]/dateien">) {
  const m = await alsMakler(req);
  if ("antwort" in m) return m.antwort;
  const x = (await req.json().catch(() => ({}))) as { art?: string; raum?: unknown; name?: unknown; typ?: unknown; groesse?: unknown };
  const art = ARTEN.find((a) => a === x.art);
  const name = typeof x.name === "string" ? x.name.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 160) : "";
  const typ = typeof x.typ === "string" ? x.typ.slice(0, 80).toLowerCase() : "";
  const groesse = typeof x.groesse === "number" && Number.isInteger(x.groesse) ? x.groesse : -1;
  if (!art || !name || groesse <= 0) return Response.json({ fehler: "Ungültige Datei" }, { status: 400 });
  if (groesse > GRENZE[art]) return Response.json({ fehler: `Datei ist zu groß (höchstens ${Math.round(GRENZE[art] / MB)} MB)` }, { status: 413 });
  // Manche Systeme schicken keinen Typ mit (z. B. .mov oder .heic): dann nach Endung urteilen
  const endungOk = art === "video" ? /\.(mp4|mov|m4v|webm|mkv)$/i.test(name) : art === "unterlage" ? /\.(pdf|jpe?g|png|webp|heic)$/i.test(name) : /\.(jpe?g|png|webp|heic|heif|avif|svg)$/i.test(name);
  if (!(typ && TYPEN[art].test(typ)) && !endungOk) return Response.json({ fehler: "Dieser Dateityp passt hier nicht" }, { status: 415 });
  if (art === "foto" && (typeof x.raum !== "string" || !/^r-[a-z0-9]{1,12}$/.test(x.raum))) return Response.json({ fehler: "Raum fehlt" }, { status: 400 });
  try {
    const e = await eigeneEinreichung(m.konto, (await ctx.params).id);
    if (!e) return nichtGefunden();
    if (!aenderbar(e)) return gesperrt();
    if (e.dateien.length >= 300) return Response.json({ fehler: "Zu viele Dateien" }, { status: 400 });
    const d = await meldeDateiAn(e.id, { art, name, typ, groesse, ...(art === "foto" ? { raum: x.raum as string } : {}) });
    return Response.json({ ok: true, datei: { ...d, empfangen: 0 } });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}
