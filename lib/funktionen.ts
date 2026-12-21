// Schalter für Funktionen, die es schon im Code gibt, die aber im ersten Schritt aus sind.
// Gesetzt als Umgebungsvariable (Vercel oder .env.local) und beim Build ausgewertet.

/**
 * Terminbuchung, Verwaltung für Makler und alle Termin-Schnittstellen (REST, Kalender, Cron,
 * Webhook, onOffice). Standard: aus. Einschalten mit HOMEVIEW_TERMINE=an.
 */
export const termineAn = process.env.HOMEVIEW_TERMINE === "an";

/** Antwort der Termin-Schnittstellen, solange sie ausgeschaltet sind. */
export const ausgeschaltet = () => Response.json({ fehler: "nicht verfügbar" }, { status: 404 });
