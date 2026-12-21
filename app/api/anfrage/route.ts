import { legeAnfrageAn } from "@/lib/portal/daten";
import { speicherNichtBereit } from "@/lib/speicher";
import { vonHier, fremdeHerkunft } from "@/lib/zugang";
import { benachrichtige } from "@/lib/benachrichtigung";

export const dynamic = "force-dynamic";

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Erste Anfrage eines Maklers, ohne Dateien. Öffentlich. */
export async function POST(req: Request) {
  if (!vonHier(req)) return fremdeHerkunft();
  const x = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  // Feld, das Menschen nicht sehen: Ist es gefüllt, war es ein Programm
  if (txt(x.webseite2, 10)) return Response.json({ ok: true });
  const o = (x.objekt && typeof x.objekt === "object" ? x.objekt : {}) as Record<string, unknown>;
  const a = {
    firma: txt(x.firma, 120),
    name: txt(x.name, 100),
    email: txt(x.email, 160),
    telefon: txt(x.telefon, 40),
    website: txt(x.website, 300),
    objekt: {
      art: (o.art === "kauf" || o.art === "miete" ? o.art : "") as "kauf" | "miete" | "",
      ort: txt(o.ort, 80),
      wohnflaeche: txt(o.wohnflaeche, 20),
      zimmer: txt(o.zimmer, 10),
    },
    nachricht: txt(x.nachricht, 3000),
  };
  if (!a.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) return Response.json({ fehler: "Name und gültige E-Mail eingeben" }, { status: 400 });
  try {
    const neu = await legeAnfrageAn(a);
    await benachrichtige(`Neue Anfrage: ${a.firma || a.name}`, `${a.name} (${a.email}) fragt einen Rundgang an.\nOrt: ${a.objekt.ort}\n\n${a.nachricht}`);
    return Response.json({ ok: true, id: neu.id });
  } catch (e) {
    return speicherNichtBereit(e);
  }
}
