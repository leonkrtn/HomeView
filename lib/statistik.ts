// Zahlen zu den Rundgängen: Aufrufe, wie weit geschaut wurde, Klicks zum Makler, Gerät.
// Ohne Cookies und ohne IP-Adressen: Jeder Seitenaufruf bekommt im Browser eine zufällige
// Kennung, die nur für diesen Aufruf gilt. Nur auf dem Server verwenden.
//
// Ablage: statistik/<objekt>/<JJJJ-MM-TT>.jsonl, eine Zeile pro Ereignis.
import { speicher } from "@/lib/speicher";

export type Ereignis = "aufruf" | "raum" | "ende" | "klick";
export interface Zeile { t: number; e: Ereignis; s: string; g: "handy" | "rechner"; r?: number }

const enc = new TextEncoder();

export async function merke(objekt: string, z: Omit<Zeile, "t">) {
  const tag = new Date().toISOString().slice(0, 10);
  const zeile: Zeile = { t: Date.now(), ...z };
  await speicher().haengeAn(`statistik/${objekt}/${tag}.jsonl`, enc.encode(JSON.stringify(zeile) + "\n"));
}

export interface Auswertung {
  aufrufe: number;
  aufrufe30: number;
  handy: number;
  rechner: number;
  /** Je Raum: Anteil der Aufrufe, die mindestens bis zu diesem Raum gekommen sind. */
  bisRaum: number[];
  /** Aufrufe, die bis zum Ende (Makler-Logo) gescrollt haben. */
  ende: number;
  klicks: number;
  /** Aufrufe je Tag, die letzten 30 Tage, ältester zuerst. */
  tage: { tag: string; aufrufe: number }[];
}

async function zeilen(objekt: string) {
  const sp = speicher();
  const dateien = await sp.liste(`statistik/${objekt}`);
  const alle: Zeile[] = [];
  for (const d of dateien) {
    const strom = await sp.lies(d);
    if (!strom) continue;
    const text = await new Response(strom).text();
    for (const l of text.split("\n")) {
      if (!l) continue;
      try { alle.push(JSON.parse(l) as Zeile); } catch { /* halbe Zeile überspringen */ }
    }
  }
  return alle;
}

export async function auswerten(objekt: string, raeume: number): Promise<Auswertung> {
  const alle = await zeilen(objekt);
  const grenze = Date.now() - 30 * 86400_000;
  const sitzungen = new Map<string, { g: Zeile["g"]; weit: number; ende: boolean; t: number }>();
  let klicks = 0;
  for (const z of alle) {
    if (z.e === "aufruf") {
      if (!sitzungen.has(z.s)) sitzungen.set(z.s, { g: z.g, weit: -1, ende: false, t: z.t });
      continue;
    }
    const s = sitzungen.get(z.s);
    if (z.e === "klick") klicks++;
    if (!s) continue;
    if (z.e === "raum" && typeof z.r === "number") s.weit = Math.max(s.weit, z.r);
    if (z.e === "ende") { s.ende = true; s.weit = Math.max(s.weit, raeume - 1); }
  }
  const liste = [...sitzungen.values()];
  const tage = new Map<string, number>();
  for (let i = 29; i >= 0; i--) tage.set(new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10), 0);
  for (const s of liste) {
    const tag = new Date(s.t).toISOString().slice(0, 10);
    if (tage.has(tag)) tage.set(tag, tage.get(tag)! + 1);
  }
  return {
    aufrufe: liste.length,
    aufrufe30: liste.filter((s) => s.t >= grenze).length,
    handy: liste.filter((s) => s.g === "handy").length,
    rechner: liste.filter((s) => s.g === "rechner").length,
    bisRaum: Array.from({ length: raeume }, (_, i) => liste.filter((s) => s.weit >= i).length),
    ende: liste.filter((s) => s.ende).length,
    klicks,
    tage: [...tage].map(([tag, aufrufe]) => ({ tag, aufrufe })),
  };
}
