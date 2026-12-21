// Kern der Anmeldung ohne Next-Abhängigkeiten: Passwort-Hashes und signierte Sitzungen.
// Getrennt von lib/zugang.ts, damit Tests und tools/passwort.ts ihn direkt nutzen können.
import { scrypt, randomBytes, timingSafeEqual, createHmac } from "node:crypto";

const SCRYPT = { N: 16384, r: 8, p: 1, laenge: 32 };

function scryptAsync(passwort: string, salz: Buffer, N: number, r: number, p: number, laenge: number) {
  return new Promise<Buffer>((ok, fehler) =>
    scrypt(passwort.normalize("NFKC"), salz, laenge, { N, r, p, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? fehler(e) : ok(k))),
  );
}

/** Hash im Format scrypt:N:r:p:salz:hash (Base64). Ohne "$", weil .env-Dateien das als Variable lesen. */
export async function hashePasswort(passwort: string) {
  const salz = randomBytes(16);
  const k = await scryptAsync(passwort, salz, SCRYPT.N, SCRYPT.r, SCRYPT.p, SCRYPT.laenge);
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salz.toString("base64"), k.toString("base64")].join(":");
}

export async function pruefePasswort(passwort: string, hash: string | undefined | null) {
  const teile = (hash ?? "").split(/[:$]/);
  if (teile.length !== 6 || teile[0] !== "scrypt") return false;
  const [, N, r, p, salz, soll] = teile;
  const sollBuf = Buffer.from(soll, "base64");
  try {
    const ist = await scryptAsync(passwort, Buffer.from(salz, "base64"), +N, +r, +p, sollBuf.length);
    return ist.length === sollBuf.length && timingSafeEqual(ist, sollBuf);
  } catch {
    return false;
  }
}

/** Lesbares Startpasswort für neue Makler-Konten (ohne leicht verwechselbare Zeichen). */
export function neuesPasswort() {
  const zeichen = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(14);
  let s = "";
  for (let i = 0; i < 14; i++) s += zeichen[b[i] % zeichen.length];
  return `${s.slice(0, 5)}-${s.slice(5, 10)}-${s.slice(10)}`;
}

// ---------- Sitzung ----------

export type Rolle = "admin" | "makler";
export interface Sitzung {
  rolle: Rolle;
  /** Admin: "admin". Makler: Konto-ID. */
  id: string;
  /** Makler: Stand des Kontos beim Anmelden; ein neues Passwort meldet überall ab. */
  v?: number;
  ablauf: number;
}

export const COOKIE = "hv_sitzung";
const DAUER = { admin: 12 * 3600, makler: 14 * 24 * 3600 } as const;

function geheimnis() {
  const g = process.env.HOMEVIEW_GEHEIMNIS ?? "";
  return g.length >= 32 ? g : null;
}

/** Ist die Admin-Anmeldung eingerichtet? */
export const adminEingerichtet = () =>
  !!(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORT_HASH && geheimnis());
/** Können sich Makler anmelden? (braucht nur das Geheimnis für die Sitzung) */
export const anmeldungEingerichtet = () => !!geheimnis();

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const signiere = (inhalt: string, g: string) => createHmac("sha256", g).update(inhalt).digest("base64url");

export function sitzungsToken(s: Omit<Sitzung, "ablauf">) {
  const g = geheimnis();
  if (!g) throw new Error("HOMEVIEW_GEHEIMNIS fehlt oder ist kürzer als 32 Zeichen");
  const inhalt = b64(JSON.stringify({ ...s, ablauf: Math.floor(Date.now() / 1000) + DAUER[s.rolle] }));
  return { wert: `${inhalt}.${signiere(inhalt, g)}`, maxAge: DAUER[s.rolle] };
}

export function liesToken(token: string | undefined): Sitzung | null {
  const g = geheimnis();
  if (!g || !token) return null;
  const [inhalt, sig] = token.split(".");
  if (!inhalt || !sig) return null;
  const soll = Buffer.from(signiere(inhalt, g));
  const ist = Buffer.from(sig);
  if (soll.length !== ist.length || !timingSafeEqual(soll, ist)) return null;
  try {
    const s = JSON.parse(Buffer.from(inhalt, "base64url").toString()) as Sitzung;
    if (s.ablauf < Date.now() / 1000) return null;
    if (s.rolle !== "admin" && s.rolle !== "makler") return null;
    return s;
  } catch {
    return null;
  }
}

