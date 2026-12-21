// Treiber "supabase": JSON-Dokumente und Zeilen in Tabellen, Uploads in Stücken in einem privaten
// Bucket. Läuft auf Vercel mit mehreren Instanzen: Änderungen sind atomar (Versionsnummer),
// Stücke werden in der Datenbank mit Versatz-Prüfung angehängt.
// Einrichten: supabase/migrations/20261223000000_einreichungen.sql ausführen, dann
// NEXT_PUBLIC_SUPABASE_URL und SUPABASE_SECRET_KEY setzen.
import { randomBytes } from "node:crypto";
import { crc32 } from "node:zlib";
import { dienstClient } from "@/lib/termine/supabase";
import { pruefeSchluessel } from "./schluessel";
import type { Speicher } from "./index";

const SEITE = 1000; // so viele Zeilen gibt Supabase je Abfrage höchstens zurück

export function supabaseSpeicher(bucket: string): Speicher {
  const db = () => dienstClient();
  const ablage = () => dienstClient().storage.from(bucket);
  const s = pruefeSchluessel;

  function pruefe<T>(r: { data: T; error: { message: string } | null }, was: string): T {
    if (r.error) throw new Error(`Supabase (${was}): ${r.error.message}`);
    return r.data;
  }

  /** Alle Ergebnisse einer Funktion, die eine Menge zurückgibt, Seite für Seite. */
  async function alleSeiten(fn: string, args: Record<string, unknown>) {
    const alle: string[] = [];
    for (let von = 0; ; von += SEITE) {
      const daten = pruefe(await db().rpc(fn, args).range(von, von + SEITE - 1), fn) as unknown as string[];
      alle.push(...daten);
      if (daten.length < SEITE) return alle;
    }
  }

  async function liesMitVersion<T>(schluessel: string) {
    const r = await db().from("homeview_dokument").select("inhalt, version").eq("schluessel", s(schluessel)).maybeSingle();
    const d = pruefe(r, "lesen") as { inhalt: T; version: number } | null;
    return d;
  }

  async function schreibe(schluessel: string, inhalt: unknown, erwartet: number | null, immer: boolean) {
    const r = await db().rpc("homeview_schreiben", { p_schluessel: s(schluessel), p_inhalt: inhalt, p_erwartet: erwartet, p_immer: immer });
    return pruefe(r, "schreiben") as number | null;
  }

  async function stand(schluessel: string) {
    const r = await db().from("homeview_teil").select("bis, crc").eq("schluessel", s(schluessel)).order("nr", { ascending: false }).limit(1).maybeSingle();
    const d = pruefe(r, "stand") as { bis: number; crc: number } | null;
    return d ? { groesse: Number(d.bis), crc: Number(d.crc) >>> 0 } : null;
  }

  return {
    name: "supabase",

    async liesJson<T>(schluessel: string) {
      return (await liesMitVersion<T>(schluessel))?.inhalt ?? null;
    },

    async schreibeJson(schluessel, wert) {
      await schreibe(schluessel, wert, null, true);
    },

    async aendereJson<T>(schluessel: string, fn: (alt: T | null) => T | null) {
      for (let versuch = 0; versuch < 8; versuch++) {
        const alt = await liesMitVersion<T>(schluessel);
        const neu = fn(alt ? structuredClone(alt.inhalt) : null);
        if (neu === null) return null;
        if ((await schreibe(schluessel, neu, alt?.version ?? null, false)) !== null) return neu;
        // Jemand hat dazwischen geschrieben: neu lesen und noch einmal
        await new Promise((r) => setTimeout(r, 20 + Math.random() * 60 * (versuch + 1)));
      }
      throw new Error(`Supabase: ${schluessel} wird gerade zu oft gleichzeitig geändert`);
    },

    liste: (ordner) => alleSeiten("homeview_liste", { p_ordner: s(ordner) }),
    ordner: (ordner) => alleSeiten("homeview_ordner", { p_ordner: s(ordner) }),

    async loesche(schluessel) {
      const objekte = await alleSeiten("homeview_loeschen", { p_schluessel: s(schluessel) });
      for (let i = 0; i < objekte.length; i += 500) {
        const r = await ablage().remove(objekte.slice(i, i + 500));
        if (r.error) console.error("[speicher] Stücke nicht gelöscht:", r.error.message);
      }
    },

    async haengeAn(schluessel, daten, versatz) {
      const vorher = (await stand(schluessel)) ?? { groesse: 0, crc: 0 };
      if (vorher.groesse !== versatz) return { ok: false, groesse: vorher.groesse };
      // Erst das Stück unter einem eigenen Namen ablegen, dann in der Datenbank eintragen
      const objekt = `${s(schluessel)}/${Date.now().toString(36)}-${randomBytes(6).toString("hex")}`;
      const hoch = await ablage().upload(objekt, daten, { contentType: "application/octet-stream", upsert: false });
      if (hoch.error) throw new Error(`Supabase (Upload): ${hoch.error.message}`);
      const r = await db().rpc("homeview_teil_anhaengen", {
        p_schluessel: schluessel, p_versatz: versatz, p_groesse: daten.byteLength, p_crc: crc32(daten, vorher.crc), p_objekt: objekt,
      });
      const neu = Number(pruefe(r, "anhängen"));
      if (neu < 0) {
        await ablage().remove([objekt]);
        return { ok: false, groesse: (await stand(schluessel))?.groesse ?? 0 };
      }
      return { ok: true, groesse: neu };
    },

    stand,

    async lies(schluessel) {
      const teile: string[] = [];
      for (let von = 0; ; von += SEITE) {
        const r = await db().from("homeview_teil").select("objekt").eq("schluessel", s(schluessel)).order("nr").range(von, von + SEITE - 1);
        const d = pruefe(r, "lesen") as { objekt: string }[];
        teile.push(...d.map((x) => x.objekt));
        if (d.length < SEITE) break;
      }
      if (!teile.length) return null;
      const lade = (objekt: string) => {
        const p = (async () => {
          const r = await ablage().download(objekt);
          if (r.error || !r.data) throw new Error(`Supabase (Download): ${r.error?.message ?? objekt}`);
          return new Uint8Array(await r.data.arrayBuffer());
        })();
        p.catch(() => {}); // Fehler kommt beim Abholen an; nicht unbehandelt liegen lassen
        return p;
      };
      let i = 0;
      // Immer schon das nächste Stück laden, während das aktuelle hinausgeht
      let naechstes: Promise<Uint8Array> | null = lade(teile[0]);
      return new ReadableStream<Uint8Array>({
        async pull(c) {
          if (!naechstes) return c.close();
          try {
            const stueck = await naechstes;
            i++;
            naechstes = i < teile.length ? lade(teile[i]) : null;
            c.enqueue(stueck);
          } catch (e) {
            c.error(e);
          }
        },
      });
    },

    async haengeZeileAn(schluessel, zeile) {
      const r = await db().from("homeview_zeile").insert({ schluessel: s(schluessel), zeile: zeile.replace(/\n/g, " ").slice(0, 2000) });
      pruefe(r, "Zeile");
    },

    liesZeilen: (ordner) => alleSeiten("homeview_zeilen", { p_ordner: s(ordner) }),
  };
}
