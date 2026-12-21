// Kleine Hilfe für Anfragen an die eigenen Schnittstellen (Client).
export async function sende<T = Record<string, unknown>>(url: string, methode: string, daten?: unknown): Promise<T> {
  const r = await fetch(url, {
    method: methode,
    headers: daten !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: daten !== undefined ? JSON.stringify(daten) : undefined,
  });
  const x = (await r.json().catch(() => ({}))) as T & { fehler?: string };
  if (!r.ok) {
    if (r.status === 401) throw new Error("Bitte neu anmelden");
    throw Object.assign(new Error(x.fehler || `Fehler ${r.status}`), { antwort: x });
  }
  return x;
}

export const datum = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("de-DE", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" }) : "";
export const datumZeit = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("de-DE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" }) : "";

export function groesse(bytes: number) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toLocaleString("de-DE", { maximumFractionDigits: 1 })} GB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toLocaleString("de-DE", { maximumFractionDigits: 1 })} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
