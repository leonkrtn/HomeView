// Lädt Objekte aus public/objekte/<id>/ (nur auf dem Server, beim Build).
import { readFile, readdir, access } from "node:fs/promises";
import path from "node:path";
import type { Objekt, FramesMeta, ObjektDaten } from "./objekt";

export * from "./objekt";

// turbopackIgnore: Medien nicht in die Serverfunktionen bündeln, nur die JSON-Dateien (next.config.ts)
const BASIS = path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "objekte");

const da = (p: string) => access(p).then(() => true, () => false);

export async function objektIds(): Promise<string[]> {
  const eintraege = await readdir(BASIS, { withFileTypes: true }).catch(() => []);
  const ids: string[] = [];
  for (const e of eintraege) {
    if (!e.isDirectory()) continue;
    const ordner = path.join(BASIS, e.name);
    if ((await da(path.join(ordner, "objekt.json"))) && (await da(path.join(ordner, "frames", "frames.json")))) {
      ids.push(e.name);
    }
  }
  return ids.sort();
}

export async function ladeObjekt(id: string): Promise<ObjektDaten | null> {
  // Nur bekannte Ordnernamen zulassen, damit kein Pfad von außen eingeschleust wird.
  if (!(await objektIds()).includes(id)) return null;
  const ordner = path.join(BASIS, id);
  const objekt = JSON.parse(await readFile(path.join(ordner, "objekt.json"), "utf8")) as Objekt;
  const frames = JSON.parse(await readFile(path.join(ordner, "frames", "frames.json"), "utf8")) as FramesMeta;
  objekt.id = id;
  return { objekt, frames };
}

export async function alleObjekte(): Promise<ObjektDaten[]> {
  const liste = await Promise.all((await objektIds()).map(ladeObjekt));
  return liste.filter((x): x is ObjektDaten => !!x);
}
