import { objektIds } from "@/lib/objekte";
import { merke, type Ereignis } from "@/lib/statistik";

export const dynamic = "force-dynamic";

const EREIGNISSE: Ereignis[] = ["aufruf", "raum", "ende", "klick"];

/**
 * Ereignisse aus dem Rundgang (navigator.sendBeacon), ohne Cookies und ohne IP-Adresse.
 *   { o: "<objekt>", e: "aufruf"|"raum"|"ende"|"klick", s: "<zufällige Kennung>", g: "handy"|"rechner", r?: <Raum ab 0> }
 */
export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > 400) return new Response(null, { status: 413 });
  let x: { o?: unknown; e?: unknown; s?: unknown; g?: unknown; r?: unknown };
  try { x = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
  const { o, e, s, g, r } = x;
  if (typeof o !== "string" || !EREIGNISSE.includes(e as Ereignis) || typeof s !== "string" || !/^[a-z0-9]{8,32}$/.test(s)) return new Response(null, { status: 400 });
  if (!(await objektIds()).includes(o)) return new Response(null, { status: 404 });
  try {
    await merke(o, {
      e: e as Ereignis,
      s,
      g: g === "handy" ? "handy" : "rechner",
      ...(typeof r === "number" && Number.isInteger(r) && r >= 0 && r < 200 ? { r } : {}),
    });
  } catch (err) {
    // Ohne eingerichteten Speicher zählt einfach nichts mit; der Rundgang merkt davon nichts.
    console.error("[statistik]", err);
  }
  return new Response(null, { status: 204 });
}
