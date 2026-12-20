import fs from "node:fs/promises";
import path from "node:path";

import type { FramesMeta, Wohnung, WohnungConfig } from "./typen";

export * from "./typen";

const ORDNER = path.join(process.cwd(), "public", "wohnungen");

export async function wohnungsSlugs(): Promise<string[]> {
  const eintraege = await fs.readdir(ORDNER, { withFileTypes: true });
  const slugs: string[] = [];
  for (const e of eintraege) {
    if (!e.isDirectory()) continue;
    try {
      await fs.access(path.join(ORDNER, e.name, "config.json"));
      await fs.access(path.join(ORDNER, e.name, "frames", "frames.json"));
      slugs.push(e.name);
    } catch {
      /* unvollständiger Ordner: überspringen */
    }
  }
  return slugs.sort();
}

export async function ladeWohnung(slug: string): Promise<Wohnung | null> {
  if (!(await wohnungsSlugs()).includes(slug)) return null;
  const lies = async <T,>(...teile: string[]) =>
    JSON.parse(await fs.readFile(path.join(ORDNER, slug, ...teile), "utf8")) as T;
  return {
    slug,
    config: await lies<WohnungConfig>("config.json"),
    frames: await lies<FramesMeta>("frames", "frames.json"),
  };
}

export async function alleWohnungen(): Promise<Wohnung[]> {
  const liste = await Promise.all((await wohnungsSlugs()).map(ladeWohnung));
  return liste.filter((w): w is Wohnung => w !== null);
}
