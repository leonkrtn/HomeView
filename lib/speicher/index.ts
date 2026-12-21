// Speicher für Anfragen, Konten, Einreichungen, hochgeladene Dateien und Statistik.
// Nur auf dem Server verwenden.
//
// Der Speicher ist austauschbar: Alles läuft über die Schnittstelle `Speicher`. Eingebaut ist der
// Treiber "lokal" (Ordner auf der Platte, Standard: .daten/ im Projekt). Für Vercel, wo die Platte
// nicht bleibt, kommt später ein zweiter Treiber dazu (z. B. Supabase Storage, Vercel Blob oder
// S3): neue Datei in lib/speicher/, die `Speicher` umsetzt, und in `speicher()` unten eintragen.
// Gewählt wird er über HOMEVIEW_SPEICHER.
import { lokal } from "./lokal";
export { pruefeSchluessel } from "./schluessel";

/**
 * Schlüssel sind Pfade aus Kleinbuchstaben, Ziffern, ".", "_", "-" und "/", z. B.
 * "konten/k_ab12.json" oder "einreichungen/e_x9/dateien/d_01".
 */
export interface Speicher {
  readonly name: string;
  /** JSON lesen; null, wenn es den Schlüssel nicht gibt. */
  liesJson<T>(schluessel: string): Promise<T | null>;
  /** JSON vollständig ersetzen (atomar: nie halb geschrieben). */
  schreibeJson(schluessel: string, wert: unknown): Promise<void>;
  /** Schlüssel direkt unter einem Ordner, ohne Unterordner, sortiert. */
  liste(ordner: string): Promise<string[]>;
  /** Unterordner direkt unter einem Ordner, sortiert. */
  ordner(ordner: string): Promise<string[]>;
  /** Schlüssel oder ganzen Ordner löschen. Fehlt er, passiert nichts. */
  loesche(schluessel: string): Promise<void>;
  /** Bytes hinten anhängen (Datei entsteht bei Bedarf). Gibt die neue Größe zurück. */
  haengeAn(schluessel: string, daten: Uint8Array): Promise<number>;
  /** Größe in Bytes oder null. */
  groesse(schluessel: string): Promise<number | null>;
  /** Inhalt als Strom oder null. */
  lies(schluessel: string): Promise<ReadableStream<Uint8Array> | null>;
}

let aktiv: Speicher | null = null;

export function speicher(): Speicher {
  if (aktiv) return aktiv;
  const art = process.env.HOMEVIEW_SPEICHER || "lokal";
  switch (art) {
    case "lokal":
      aktiv = lokal(process.env.HOMEVIEW_DATEN);
      break;
    // case "supabase": aktiv = supabaseSpeicher(); break;
    default:
      throw new SpeicherFehler(`Unbekannter Speicher "${art}" (HOMEVIEW_SPEICHER)`);
  }
  return aktiv;
}

export class SpeicherFehler extends Error {}

/** Antwort für Route-Handler, wenn der Speicher nicht geht (z. B. lokal auf Vercel). */
export function speicherNichtBereit(e: unknown) {
  console.error("[speicher]", e);
  return Response.json(
    { fehler: "Der Speicher ist noch nicht eingerichtet. Bitte später noch einmal versuchen." },
    { status: 503 },
  );
}
