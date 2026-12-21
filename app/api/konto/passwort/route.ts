import { cookies } from "next/headers";
import { alsMakler } from "@/lib/portal/wache";
import { aendereKonto } from "@/lib/portal/daten";
import { pruefePasswort, hashePasswort, bremse, sitzungsToken, cookieOptionen, COOKIE } from "@/lib/zugang";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

/** Eigenes Passwort ändern. Meldet andere Geräte ab, dieses bleibt angemeldet. */
export async function POST(req: Request) {
  const m = await alsMakler(req);
  if ("antwort" in m) return m.antwort;
  const x = (await req.json().catch(() => ({}))) as { alt?: unknown; neu?: unknown };
  const alt = typeof x.alt === "string" ? x.alt : "";
  const neu = typeof x.neu === "string" ? x.neu : "";
  if (neu.length < 10 || neu.length > 200) return Response.json({ fehler: "Das neue Passwort braucht mindestens 10 Zeichen" }, { status: 400 });
  if (!(await pruefePasswort(alt, m.konto.passwortHash))) {
    await bremse();
    return Response.json({ fehler: "Das bisherige Passwort stimmt nicht" }, { status: 400 });
  }
  try {
    const hash = await hashePasswort(neu);
    const k = await aendereKonto(m.konto.id, (y) => { y.passwortHash = hash; y.version += 1; });
    if (k) {
      const t = sitzungsToken({ rolle: "makler", id: k.id, v: k.version });
      (await cookies()).set(COOKIE, t.wert, cookieOptionen(t.maxAge));
    }
    return Response.json({ ok: true });
  } catch (err) {
    return speicherNichtBereit(err);
  }
}
