// iCalendar: Feed für Google, Outlook und Apple sowie ein einfacher Import belegter Zeiten.
import type { TerminZeile } from "./supabase";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const stempel = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Zeilen über 75 Zeichen umbrechen (RFC 5545). */
function falten(zeile: string) {
  const teile: string[] = [];
  let rest = zeile;
  while (rest.length > 74) {
    teile.push(rest.slice(0, 74));
    rest = " " + rest.slice(74);
  }
  teile.push(rest);
  return teile.join("\r\n");
}

export function kalenderFeed(name: string, termine: TerminZeile[]) {
  const z = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rundgang//Besichtigungen//DE",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${esc(`Besichtigungen ${name}`)}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT15M",
  ];
  for (const t of termine) {
    const beschreibung = [
      `${t.name} <${t.email}>`,
      t.telefon ? `Tel. ${t.telefon}` : "",
      t.nachricht ?? "",
      `Status: ${t.status}`,
    ].filter(Boolean).join("\n");
    z.push(
      "BEGIN:VEVENT",
      `UID:${t.id}@rundgang`,
      `DTSTAMP:${stempel(new Date(t.geaendert).toISOString())}`,
      `DTSTART:${stempel(new Date(t.start).toISOString())}`,
      `DTEND:${stempel(new Date(t.ende).toISOString())}`,
      `SUMMARY:${esc(`Besichtigung: ${t.objekt_titel} (${t.name})`)}`,
      `DESCRIPTION:${esc(beschreibung)}`,
      `STATUS:${t.status === "bestaetigt" ? "CONFIRMED" : t.status === "abgesagt" ? "CANCELLED" : "TENTATIVE"}`,
      "END:VEVENT"
    );
  }
  z.push("END:VCALENDAR");
  return z.map(falten).join("\r\n") + "\r\n";
}

/**
 * Liest belegte Zeiten aus einer ICS-Datei (z. B. die geheime iCal-Adresse von Google oder Outlook).
 * Berücksichtigt DTSTART/DTEND in UTC, mit TZID (als Ortszeit der Zone) und ganztägige Termine.
 * Wiederholungsregeln (RRULE) werden nicht aufgelöst; dafür den Kalender als Einzeltermine freigeben.
 */
export function belegteZeiten(ics: string, zoneStandard: string, lokalZuUtc: (j: number, m: number, t: number, h: number, mi: number, z: string) => number) {
  const zeilen = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const ergebnis: { start: number; ende: number }[] = [];
  let ev: Record<string, string> | null = null;
  const lies = (wert: string, param: string) => {
    const m = wert.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
    if (!m) return NaN;
    const [, j, mo, t, h, mi, , z] = m;
    if (!h) return lokalZuUtc(+j, +mo, +t, 0, 0, zoneStandard);
    if (z) return Date.UTC(+j, +mo - 1, +t, +h, +mi);
    const tz = param.match(/TZID=([^;:]+)/)?.[1] ?? zoneStandard;
    try {
      return lokalZuUtc(+j, +mo, +t, +h, +mi, tz);
    } catch {
      return lokalZuUtc(+j, +mo, +t, +h, +mi, zoneStandard);
    }
  };
  for (const zeile of zeilen) {
    if (zeile === "BEGIN:VEVENT") ev = {};
    else if (zeile === "END:VEVENT" && ev) {
      const s = lies(ev.DTSTART ?? "", ev.DTSTART_P ?? "");
      let e = lies(ev.DTEND ?? "", ev.DTEND_P ?? "");
      if (Number.isNaN(e) && !Number.isNaN(s)) e = s + (ev.DTSTART?.length === 8 ? 86_400_000 : 3_600_000);
      const frei = ev.TRANSP === "TRANSPARENT" || ev.STATUS === "CANCELLED";
      if (!frei && !Number.isNaN(s) && e > s) ergebnis.push({ start: s, ende: e });
      ev = null;
    } else if (ev) {
      const i = zeile.indexOf(":");
      if (i < 0) continue;
      const kopf = zeile.slice(0, i), wert = zeile.slice(i + 1);
      const [name, ...param] = kopf.split(";");
      if (name === "DTSTART" || name === "DTEND") {
        ev[name] = wert;
        ev[name + "_P"] = param.join(";");
      } else if (name === "TRANSP" || name === "STATUS") ev[name] = wert;
    }
  }
  return ergebnis;
}
