// Baut das ZIP einer Einreichung als Strom (nur auf dem Server).
import { zip, zipText, type ZipEintrag } from "@/lib/zip";
import { bauePaket } from "./paket";
import { dateienMitStand, dateiInhalt } from "./daten";
import type { Einreichung } from "./typen";

export async function einreichungsZip(e: Einreichung) {
  const paket = bauePaket(e, e.objektId);
  const dateien = await dateienMitStand(e);
  const ordner = paket.id;
  const eintraege: ZipEintrag[] = [
    zipText(`${ordner}/ANLEITUNG.md`, paket.anleitung),
    zipText(`${ordner}/objekt.json`, JSON.stringify(paket.objekt, null, 2) + "\n"),
    zipText(`${ordner}/einreichung.json`, JSON.stringify({ ...e, dateien }, null, 2) + "\n"),
  ];
  for (const d of dateien) {
    const p = paket.pfade.get(d.id);
    // Nur vollständig hochgeladene Dateien kommen ins ZIP
    if (!p || d.empfangen !== d.groesse) continue;
    eintraege.push({ name: `${ordner}/${p}`, groesse: d.groesse, crc: d.crc, datum: new Date(d.erstellt), inhalt: () => dateiInhalt(e.id, d.id) });
  }
  return { name: `${ordner}.zip`, ...zip(eintraege) };
}
