// Zeitzonen ohne Zusatzbibliothek: Umrechnung über Intl.

/** Abstand der Zeitzone zu UTC in Millisekunden zum Zeitpunkt `ms`. */
export function zonenAbstand(ms: number, zone: string) {
  const teile = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(ms));
  const z = Object.fromEntries(teile.map((p) => [p.type, p.value]));
  const lokal = Date.UTC(+z.year, +z.month - 1, +z.day, +z.hour, +z.minute, +z.second);
  return lokal - Math.floor(ms / 1000) * 1000;
}

/** Lokale Uhrzeit in einer Zeitzone -> UTC-Millisekunden. */
export function lokalZuUtc(jahr: number, monat: number, tag: number, stunde: number, minute: number, zone: string) {
  const geraten = Date.UTC(jahr, monat - 1, tag, stunde, minute);
  let ms = geraten - zonenAbstand(geraten, zone);
  // Zweiter Durchgang für Tage mit Zeitumstellung
  ms = geraten - zonenAbstand(ms, zone);
  return ms;
}

/** Datum (Jahr, Monat, Tag, Wochentag) eines Zeitpunkts in einer Zeitzone. */
export function lokalesDatum(ms: number, zone: string) {
  const z = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value])
  );
  const wochentag = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(z.weekday);
  return { jahr: +z.year, monat: +z.month, tag: +z.day, wochentag };
}

export const isoDatum = (j: number, m: number, t: number) =>
  `${j}-${String(m).padStart(2, "0")}-${String(t).padStart(2, "0")}`;
