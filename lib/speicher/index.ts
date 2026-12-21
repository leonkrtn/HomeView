// Speicher für Anfragen, Konten, Einreichungen, hochgeladene Dateien und Statistik.
// Nur auf dem Server verwenden.
//
// Der Speicher ist austauschbar: Alles läuft über die Schnittstelle `Speicher`.
//   lokal     Ordner auf der Platte (Standard: .daten/ im Projekt). Entwicklung, eigener Server.
//   supabase  Tabellen und ein privater Bucket in Supabase (supabase/migrations/…_einreichungen.sql).
//             Für Vercel, wo die Platte nicht bleibt.
// Gewählt über HOMEVIEW_SPEICHER. Ohne Angabe: supabase, wenn NEXT_PUBLIC_SUPABASE_URL und
// SUPABASE_SECRET_KEY gesetzt sind, sonst lokal.
import { lokal } from "./lokal";
import { supabaseSpeicher } from "./supabase";
export { pruefeSchluessel } from "./schluessel";

/**
 * Schlüssel sind Pfade aus Kleinbuchstaben, Ziffern, ".", "_", "-" und "/", z. B.
 * "konten/k-ab12.json" oder "einreichungen/e-x9/dateien/d-01.bin".
 *
 * Drei Arten von Inhalten, jede mit eigenen Methoden:
 * - JSON-Dokumente (Anfragen, Konten, Einreichungen)
 * - Dateien, die in Stücken wachsen (Uploads); Größe und CRC32 führt der Speicher mit
 * - Zeilen, die nur angehängt werden (Statistik)
 */
export interface Speicher {
  readonly name: string;

  /** JSON lesen; null, wenn es den Schlüssel nicht gibt. */
  liesJson<T>(schluessel: string): Promise<T | null>;
  /** JSON vollständig ersetzen. */
  schreibeJson(schluessel: string, wert: unknown): Promise<void>;
  /**
   * JSON ändern, ohne dass gleichzeitige Änderungen verloren gehen (auch über mehrere
   * Server-Instanzen hinweg). `fn` bekommt den aktuellen Stand und gibt den neuen zurück; null
   * heißt: nichts schreiben. `fn` kann mehrmals laufen, wenn jemand dazwischen geschrieben hat.
   */
  aendereJson<T>(schluessel: string, fn: (alt: T | null) => T | null): Promise<T | null>;
  /** JSON-Schlüssel direkt unter einem Ordner, ohne Unterordner, sortiert. */
  liste(ordner: string): Promise<string[]>;
  /** Unterordner direkt unter einem Ordner, sortiert. */
  ordner(ordner: string): Promise<string[]>;
  /** Schlüssel und alles darunter löschen (Dokumente, Dateien, Zeilen). Fehlt er, passiert nichts. */
  loesche(schluessel: string): Promise<void>;

  /**
   * Bytes an eine Datei anhängen, aber nur, wenn sie gerade genau `versatz` Bytes groß ist.
   * So kommt kein Stück doppelt hinein, auch wenn ein Upload wiederholt wird.
   */
  haengeAn(schluessel: string, daten: Uint8Array, versatz: number): Promise<{ ok: boolean; groesse: number }>;
  /** Größe und CRC32 einer Datei, oder null. */
  stand(schluessel: string): Promise<{ groesse: number; crc: number } | null>;
  /** Inhalt als Strom oder null. */
  lies(schluessel: string): Promise<ReadableStream<Uint8Array> | null>;

  /** Eine Textzeile anhängen. */
  haengeZeileAn(schluessel: string, zeile: string): Promise<void>;
  /** Alle Zeilen unter einem Ordner (Reihenfolge innerhalb eines Schlüssels bleibt erhalten). */
  liesZeilen(ordner: string): Promise<string[]>;
}

let aktiv: Speicher | null = null;

export function speicherArt() {
  return process.env.HOMEVIEW_SPEICHER || (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY ? "supabase" : "lokal");
}

export function speicher(): Speicher {
  if (aktiv) return aktiv;
  const art = speicherArt();
  switch (art) {
    case "lokal":
      aktiv = lokal(process.env.HOMEVIEW_DATEN);
      break;
    case "supabase":
      aktiv = supabaseSpeicher(process.env.HOMEVIEW_BUCKET || "homeview");
      break;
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
