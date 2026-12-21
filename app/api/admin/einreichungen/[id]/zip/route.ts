import { alsAdmin, nichtGefunden } from "@/lib/portal/wache";
import { einreichung } from "@/lib/portal/daten";
import { einreichungsZip } from "@/lib/portal/zipbau";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";
// Große Videos brauchen beim Herunterladen eine Weile; auf Vercel sonst nach 60 s abgebrochen
export const maxDuration = 300;

/** ZIP mit objekt.json, Anleitung, Video, Fotos und Unterlagen; wird beim Herunterladen gebaut. */
export async function GET(_req: Request, ctx: RouteContext<"/api/admin/einreichungen/[id]/zip">) {
  const nein = await alsAdmin();
  if (nein) return nein;
  const { id } = await ctx.params;
  try {
    const e = await einreichung(id);
    if (!e) return nichtGefunden();
    const z = await einreichungsZip(e);
    return new Response(z.strom, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Length": String(z.laenge),
        "Content-Disposition": `attachment; filename="${z.name}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}
