#!/usr/bin/env node
// onOffice von der Kommandozeile, ohne Website und ohne Datenbank.
//
//   ONOFFICE_TOKEN=… ONOFFICE_SECRET=… node tools/onoffice.ts test
//       prüft Token und Secret (liest ein Objekt)
//   ONOFFICE_TOKEN=… ONOFFICE_SECRET=… node tools/onoffice.ts objekt <Objektnummer oder ID> [ordner-id]
//       holt ein Objekt aus onOffice und gibt das Grundgerüst einer objekt.json aus
//       (Titel, Adresse, Preise, Eckdaten, Texte, Lage). Räume, Fotos und englische Texte kommen danach dazu.
//
// Braucht Node 22.18 oder neuer (führt TypeScript direkt aus).
import { onofficeEins } from "../lib/onoffice/client.ts";
import { OBJEKT_FELDER, objektAusOnOffice, objektSuchen } from "../lib/onoffice/abbildung.ts";

const token = process.env.ONOFFICE_TOKEN, secret = process.env.ONOFFICE_SECRET;
const [befehl, wert, ordner] = process.argv.slice(2);

function ende(text: string): never {
  console.error(text);
  process.exit(1);
}

if (!befehl || !["test", "objekt"].includes(befehl)) {
  ende("Aufruf: node tools/onoffice.ts test | objekt <Objektnummer oder ID> [ordner-id]");
}
if (!token || !secret) ende("ONOFFICE_TOKEN und ONOFFICE_SECRET setzen (API-Benutzer aus onOffice).");
const z = { token, secret, server: process.env.ONOFFICE_SERVER };

try {
  if (befehl === "test") {
    await onofficeEins(z, { aktion: "lesen", typ: "estate", parameter: { data: ["Id"], listlimit: 1 } });
    console.log("Verbindung zu onOffice steht.");
  } else {
    if (!wert) ende("Objektnummer oder ID fehlt.");
    const ref = /^\d+$/.test(wert) ? { id: Number(wert) } : { objektnr: wert };
    let [d] = await onofficeEins(z, objektSuchen(ref, OBJEKT_FELDER)!);
    // eine reine Zahl kann auch eine externe Objektnummer sein
    if (!d && ref.id) [d] = await onofficeEins(z, objektSuchen({ objektnr: wert }, OBJEKT_FELDER)!);
    if (!d) ende(`Kein Objekt mit ${wert} gefunden.`);
    const id = ordner ?? String(d.elements.objektnr_extern || wert).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    console.log(JSON.stringify(objektAusOnOffice(d, id), null, 2));
  }
} catch (e) {
  ende(`onOffice: ${e instanceof Error ? e.message : String(e)}`);
}
