import { alsAdmin } from "@/lib/portal/wache";
import { legeKontoAn, ohneHash } from "@/lib/portal/daten";
import { hashePasswort, neuesPasswort } from "@/lib/zugang";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Konto von Hand anlegen. Das Startpasswort kommt genau einmal zurück. */
export async function POST(req: Request) {
  const nein = await alsAdmin(req);
  if (nein) return nein;
  const x = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const email = txt(x.email, 160), name = txt(x.name, 100), firma = txt(x.firma, 120);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ fehler: "Name und gültige E-Mail eingeben" }, { status: 400 });
  if (process.env.ADMIN_EMAIL && email.toLowerCase() === process.env.ADMIN_EMAIL.toLowerCase())
    return Response.json({ fehler: "Diese Adresse ist der Admin-Login" }, { status: 400 });
  try {
    const passwort = neuesPasswort();
    const k = await legeKontoAn({ email, name, firma, passwortHash: await hashePasswort(passwort) });
    return Response.json({ ok: true, konto: ohneHash(k), passwort });
  } catch (e) {
    if (e instanceof Error && e.message.includes("schon ein Konto")) return Response.json({ fehler: e.message }, { status: 409 });
    return speicherNichtBereit(e);
  }
}
