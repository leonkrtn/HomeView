import { cookies } from "next/headers";
import {
  COOKIE, sitzungsToken, cookieOptionen, pruefePasswort, gleicheMail, vonHier, fremdeHerkunft, bremse, anmeldungEingerichtet,
} from "@/lib/zugang";
import { kontoMitMail, aendereKonto } from "@/lib/portal/daten";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

/** Eine Anmeldung für beide: zuerst der Admin (Umgebungsvariablen), dann die Makler-Konten. */
export async function POST(req: Request) {
  if (!vonHier(req)) return fremdeHerkunft();
  if (!anmeldungEingerichtet()) return Response.json({ fehler: "Die Anmeldung ist noch nicht eingerichtet (HOMEVIEW_GEHEIMNIS fehlt)." }, { status: 503 });
  const x = (await req.json().catch(() => ({}))) as { email?: unknown; passwort?: unknown };
  const email = typeof x.email === "string" ? x.email.slice(0, 200) : "";
  const passwort = typeof x.passwort === "string" ? x.passwort.slice(0, 200) : "";
  if (!email || !passwort) return Response.json({ fehler: "E-Mail und Passwort eingeben" }, { status: 400 });
  const jar = await cookies();

  const adminMail = process.env.ADMIN_EMAIL;
  if (adminMail && gleicheMail(email, adminMail)) {
    if (await pruefePasswort(passwort, process.env.ADMIN_PASSWORT_HASH)) {
      const t = sitzungsToken({ rolle: "admin", id: "admin" });
      jar.set(COOKIE, t.wert, cookieOptionen(t.maxAge));
      return Response.json({ weiter: "/de/admin" });
    }
    await bremse();
    return Response.json({ fehler: "E-Mail oder Passwort stimmt nicht" }, { status: 401 });
  }

  try {
    const k = await kontoMitMail(email);
    if (k && (await pruefePasswort(passwort, k.passwortHash))) {
      await aendereKonto(k.id, (y) => { y.letzteAnmeldung = new Date().toISOString(); });
      const t = sitzungsToken({ rolle: "makler", id: k.id, v: k.version });
      jar.set(COOKIE, t.wert, cookieOptionen(t.maxAge));
      return Response.json({ weiter: "/de/konto" });
    }
  } catch (e) {
    return speicherNichtBereit(e);
  }
  await bremse();
  return Response.json({ fehler: "E-Mail oder Passwort stimmt nicht" }, { status: 401 });
}
