// Treiber "lokal": legt alles als Dateien in einem Ordner ab. Gut für die Entwicklung und für
// einen eigenen Server mit einer einzigen Instanz. Auf Vercel bleibt die Platte nicht erhalten,
// dort den Treiber "supabase" nehmen.
import { mkdir, readFile, writeFile, rename, readdir, rm, appendFile, stat, open } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { randomBytes } from "node:crypto";
import { crc32 } from "node:zlib";
import { pruefeSchluessel } from "./schluessel.ts";
import type { Speicher } from "./index.ts";

// Änderungen am selben Schlüssel nacheinander (reicht hier: eine Instanz, ein Prozess)
const sperren = new Map<string, Promise<unknown>>();
async function mitSperre<T>(schluessel: string, fn: () => Promise<T>): Promise<T> {
  const davor = sperren.get(schluessel) ?? Promise.resolve();
  const lauf = davor.then(fn, fn);
  const ende = lauf.catch(() => {});
  sperren.set(schluessel, ende);
  try {
    return await lauf;
  } finally {
    if (sperren.get(schluessel) === ende) sperren.delete(schluessel);
  }
}

export function lokal(wurzel?: string): Speicher {
  const basis = path.resolve(wurzel || path.join(/*turbopackIgnore: true*/ process.cwd(), ".daten"));
  const pfad = (s: string) => path.join(basis, ...pruefeSchluessel(s).split("/"));
  const fehlt = (e: unknown) => (e as NodeJS.ErrnoException)?.code === "ENOENT";
  // Neben jeder wachsenden Datei: ihr CRC32 (die Größe kommt von der Platte)
  const crcPfad = (s: string) => `${pfad(s)}.crc`;

  async function liesJson<T>(s: string) {
    try {
      return JSON.parse(await readFile(pfad(s), "utf8")) as T;
    } catch (e) {
      if (fehlt(e)) return null;
      throw e;
    }
  }
  async function schreibeJson(s: string, wert: unknown) {
    const ziel = pfad(s);
    await mkdir(path.dirname(ziel), { recursive: true });
    const tmp = `${ziel}.${randomBytes(4).toString("hex")}.tmp`;
    await writeFile(tmp, JSON.stringify(wert, null, 2));
    await rename(tmp, ziel);
  }
  async function eintraege(o: string) {
    try {
      return await readdir(pfad(o), { withFileTypes: true });
    } catch (e) {
      if (fehlt(e)) return [];
      throw e;
    }
  }
  async function stand(s: string) {
    try {
      const groesse = (await stat(pfad(s))).size;
      const crc = Number(await readFile(crcPfad(s), "utf8").catch(() => "0")) >>> 0;
      return { groesse, crc };
    } catch (e) {
      if (fehlt(e)) return null;
      throw e;
    }
  }

  return {
    name: "lokal",
    liesJson,
    schreibeJson,

    aendereJson<T>(s: string, fn: (alt: T | null) => T | null) {
      return mitSperre(s, async () => {
        const neu = fn(await liesJson<T>(s));
        if (neu !== null) await schreibeJson(s, neu);
        return neu;
      });
    },

    async liste(o) {
      return (await eintraege(o)).filter((x) => x.isFile() && x.name.endsWith(".json")).map((x) => `${o}/${x.name}`).sort();
    },

    async ordner(o) {
      return (await eintraege(o)).filter((x) => x.isDirectory()).map((x) => `${o}/${x.name}`).sort();
    },

    async loesche(s) {
      await rm(pfad(s), { recursive: true, force: true });
      await rm(crcPfad(s), { force: true });
    },

    haengeAn(s, daten, versatz) {
      return mitSperre(s, async () => {
        const vorher = (await stand(s)) ?? { groesse: 0, crc: 0 };
        if (vorher.groesse !== versatz) return { ok: false, groesse: vorher.groesse };
        const ziel = pfad(s);
        await mkdir(path.dirname(ziel), { recursive: true });
        await appendFile(ziel, daten);
        await writeFile(crcPfad(s), String(crc32(daten, vorher.crc)));
        return { ok: true, groesse: vorher.groesse + daten.byteLength };
      });
    },

    stand,

    async lies(s) {
      try {
        const f = await open(pfad(s));
        return Readable.toWeb(f.createReadStream()) as ReadableStream<Uint8Array>;
      } catch (e) {
        if (fehlt(e)) return null;
        throw e;
      }
    },

    async haengeZeileAn(s, zeile) {
      const ziel = pfad(s);
      await mkdir(path.dirname(ziel), { recursive: true });
      await appendFile(ziel, zeile.replace(/\n/g, " ") + "\n");
    },

    async liesZeilen(o) {
      const zeilen: string[] = [];
      for (const x of await eintraege(o)) {
        if (!x.isFile()) continue;
        const text = await readFile(path.join(pfad(o), x.name), "utf8");
        for (const l of text.split("\n")) if (l) zeilen.push(l);
      }
      return zeilen;
    },
  };
}
