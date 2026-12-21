// Anmeldung für Admin und Makler. Nur auf dem Server verwenden.
//
// Admin: E-Mail und Passwort-Hash stehen in Umgebungsvariablen, nie im Code:
//   ADMIN_EMAIL           Login-Adresse des Admins
//   ADMIN_PASSWORT_HASH   Hash aus `npm run passwort -- "<passwort>"`
//   HOMEVIEW_GEHEIMNIS    zufällige Zeichenkette (mind. 32 Zeichen), signiert die Sitzungen
// Makler: Konten legt der Admin an, der Hash liegt im Speicher (lib/portal/daten.ts).
//
// Die Sitzung ist ein signiertes Cookie (HMAC-SHA256), HttpOnly, SameSite=Lax.
import { cookies } from "next/headers";
import { liesToken, COOKIE } from "./zugang-kern";

export * from "./zugang-kern";

/** Sitzung aus dem Cookie der aktuellen Anfrage (Server-Komponenten und Route-Handler). */
export async function sitzung() {
  return liesToken((await cookies()).get(COOKIE)?.value);
}

export function cookieOptionen(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/**
 * Schutz gegen Anfragen von fremden Seiten (CSRF): Ändernde Anfragen müssen von der eigenen
 * Adresse kommen. Browser schicken bei fetch/POST immer einen Origin-Header mit.
 */
export function vonHier(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const nichtErlaubt = () => Response.json({ fehler: "Nicht angemeldet" }, { status: 401 });
export const fremdeHerkunft = () => Response.json({ fehler: "Anfrage nicht erlaubt" }, { status: 403 });

/** Vergleicht E-Mail-Adressen ohne Rücksicht auf Groß- und Kleinschreibung. */
export const gleicheMail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Kurze Pause bei falschem Passwort, gegen schnelles Durchprobieren. */
export const bremse = () => new Promise((r) => setTimeout(r, 600 + Math.random() * 400));
