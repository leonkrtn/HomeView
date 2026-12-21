// Erzeugt den Hash für ADMIN_PASSWORT_HASH und ein Sitzungsgeheimnis.
//   npm run passwort -- "mein passwort"
// Das Passwort selbst gehört nie ins Repository, nur der Hash in die Umgebungsvariablen.
import { randomBytes } from "node:crypto";
import { hashePasswort } from "../lib/zugang-kern.ts";

const passwort = process.argv[2];
if (!passwort) {
  console.error('Aufruf: npm run passwort -- "<passwort>"');
  process.exit(1);
}
console.log(`ADMIN_PASSWORT_HASH='${await hashePasswort(passwort)}'`);
console.log(`HOMEVIEW_GEHEIMNIS='${randomBytes(32).toString("base64url")}'`);
