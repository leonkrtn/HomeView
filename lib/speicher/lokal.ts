// Treiber "lokal": legt alles als Dateien in einem Ordner ab. Gut für die Entwicklung und für
// einen eigenen Server. Auf Vercel bleibt die Platte nicht erhalten, dort einen anderen Treiber
// nehmen (siehe lib/speicher/index.ts).
import { mkdir, readFile, writeFile, rename, readdir, rm, appendFile, stat, open } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { randomBytes } from "node:crypto";
import { pruefeSchluessel } from "./schluessel.ts";
import type { Speicher } from "./index.ts";

export function lokal(wurzel?: string): Speicher {
  const basis = path.resolve(wurzel || path.join(/*turbopackIgnore: true*/ process.cwd(), ".daten"));
  const pfad = (s: string) => path.join(basis, ...pruefeSchluessel(s).split("/"));
  const fehlt = (e: unknown) => (e as NodeJS.ErrnoException)?.code === "ENOENT";

  return {
    name: "lokal",

    async liesJson<T>(s: string) {
      try {
        return JSON.parse(await readFile(pfad(s), "utf8")) as T;
      } catch (e) {
        if (fehlt(e)) return null;
        throw e;
      }
    },

    async schreibeJson(s, wert) {
      const ziel = pfad(s);
      await mkdir(path.dirname(ziel), { recursive: true });
      const tmp = `${ziel}.${randomBytes(4).toString("hex")}.tmp`;
      await writeFile(tmp, JSON.stringify(wert, null, 2));
      await rename(tmp, ziel);
    },

    async liste(o) {
      try {
        const e = await readdir(pfad(o), { withFileTypes: true });
        return e.filter((x) => x.isFile() && !x.name.endsWith(".tmp")).map((x) => `${o}/${x.name}`).sort();
      } catch (e) {
        if (fehlt(e)) return [];
        throw e;
      }
    },

    async ordner(o) {
      try {
        const e = await readdir(pfad(o), { withFileTypes: true });
        return e.filter((x) => x.isDirectory()).map((x) => `${o}/${x.name}`).sort();
      } catch (e) {
        if (fehlt(e)) return [];
        throw e;
      }
    },

    async loesche(s) {
      await rm(pfad(s), { recursive: true, force: true });
    },

    async haengeAn(s, daten) {
      const ziel = pfad(s);
      await mkdir(path.dirname(ziel), { recursive: true });
      await appendFile(ziel, daten);
      return (await stat(ziel)).size;
    },

    async groesse(s) {
      try {
        return (await stat(pfad(s))).size;
      } catch (e) {
        if (fehlt(e)) return null;
        throw e;
      }
    },

    async lies(s) {
      try {
        const f = await open(pfad(s));
        return Readable.toWeb(f.createReadStream()) as ReadableStream<Uint8Array>;
      } catch (e) {
        if (fehlt(e)) return null;
        throw e;
      }
    },
  };
}
