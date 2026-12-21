import { lokalZuUtc, lokalesDatum, isoDatum } from "./zeit";

export interface Regel { wochentag: number; von: string; bis: string }
export interface Zeitraum { start: number; ende: number }
export interface Einstellungen {
  zeitzone: string;
  dauer: number;      // Minuten
  puffer: number;     // Minuten zwischen zwei Terminen
  vorlaufStd: number; // frühestens so viele Stunden ab jetzt
  tage: number;       // so viele Tage im Voraus anzeigen
}
export interface Tag { datum: string; slots: string[] }

const MIN = 60_000;
const hm = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return { h, m: m || 0 };
};

/** Freie Termine aus Wochenregeln minus belegter Zeiten (Termine, Sperrzeiten, externer Kalender). */
export function freieSlots(regeln: Regel[], belegt: Zeitraum[], e: Einstellungen, jetzt = Date.now()): Tag[] {
  const frueheste = jetzt + e.vorlaufStd * 60 * MIN;
  const tage: Tag[] = [];
  const schritt = (e.dauer + e.puffer) * MIN;
  const blockiert = belegt.map((b) => ({ start: b.start - e.puffer * MIN, ende: b.ende + e.puffer * MIN }));

  for (let i = 0; i < e.tage; i++) {
    // Mittag nehmen, damit Zeitumstellungen das Datum nicht verschieben
    const d = lokalesDatum(jetzt + i * 24 * 60 * MIN, e.zeitzone);
    const slots: string[] = [];
    for (const r of regeln.filter((x) => x.wochentag === d.wochentag)) {
      const v = hm(r.von), b = hm(r.bis);
      const anfang = lokalZuUtc(d.jahr, d.monat, d.tag, v.h, v.m, e.zeitzone);
      const schluss = lokalZuUtc(d.jahr, d.monat, d.tag, b.h, b.m, e.zeitzone);
      for (let s = anfang; s + e.dauer * MIN <= schluss; s += schritt) {
        const ende = s + e.dauer * MIN;
        if (s < frueheste) continue;
        if (blockiert.some((x) => s < x.ende && ende > x.start)) continue;
        slots.push(new Date(s).toISOString());
      }
    }
    slots.sort();
    tage.push({ datum: isoDatum(d.jahr, d.monat, d.tag), slots: [...new Set(slots)] });
  }
  return tage;
}

export const STANDARD_REGELN: Regel[] = [1, 2, 3, 4, 5]
  .map((w) => ({ wochentag: w, von: "10:00", bis: "18:00" }))
  .concat([{ wochentag: 6, von: "10:00", bis: "14:00" }]);
