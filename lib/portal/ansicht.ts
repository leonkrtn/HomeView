// Daten für die Seiten der Verwaltung und des Makler-Kontos (Server).
import { anfragen, einreichungen, konten, ohneHash, dateienMitStand } from "./daten";
import type { Einreichung, Stand } from "./typen";
import { alleObjekte, ladeObjekt, t } from "@/lib/objekte";
import { auswerten, type Auswertung } from "@/lib/statistik";

export interface ProjektZeile {
  id: string;
  titel: string;
  ort: string;
  kontoId: string;
  konto: string;
  stand: Stand;
  erstellt: string;
  geaendert?: string;
  eingereicht?: string;
  objektId?: string;
  raeume: number;
  dateien: number;
  bytes: number;
  offen: number;
  video: boolean;
  fotos: number;
}

const RANG: Record<Stand, number> = { eingereicht: 0, in_arbeit: 1, entwurf: 2, online: 3 };

export async function projektZeile(e: Einreichung, kontoName: string): Promise<ProjektZeile> {
  const d = await dateienMitStand(e);
  const fertig = (y: (typeof d)[number]) => y.empfangen === y.groesse;
  return {
    id: e.id, titel: e.daten.titel, ort: e.daten.adresse.ort, kontoId: e.kontoId, konto: kontoName,
    stand: e.stand, erstellt: e.erstellt, geaendert: e.geaendert, eingereicht: e.eingereicht, objektId: e.objektId,
    raeume: e.daten.raeume.length,
    dateien: d.length, bytes: d.reduce((n, y) => n + y.empfangen, 0), offen: d.filter((y) => !fertig(y)).length,
    video: d.some((y) => y.art === "video" && fertig(y)),
    fotos: d.filter((y) => y.art === "foto" && fertig(y)).length,
  };
}

/** Alles, was die Verwaltung braucht. Klein genug, um es auf jeder Seite ganz zu laden. */
export async function verwaltung() {
  const [a, e, k, objekte] = await Promise.all([anfragen(), einreichungen(), konten(), alleObjekte()]);
  const namen = new Map(k.map((x) => [x.id, x.firma ? `${x.name}, ${x.firma}` : x.name]));
  const projekte = await Promise.all(e.map((x) => projektZeile(x, namen.get(x.kontoId) ?? "Konto gelöscht")));
  projekte.sort((p, q) => RANG[p.stand] - RANG[q.stand] || (q.eingereicht ?? q.erstellt).localeCompare(p.eingereicht ?? p.erstellt));
  return {
    anfragen: a,
    projekte,
    konten: k.map(ohneHash),
    rundgaenge: objekte.map((o) => ({ id: o.objekt.id, titel: o.objekt.titel.de })),
    zahlen: {
      anfragen: a.filter((x) => x.stand === "neu").length,
      projekte: projekte.filter((p) => p.stand === "eingereicht").length,
    },
  };
}

export type Verwaltung = Awaited<ReturnType<typeof verwaltung>>;

// ---------- Makler-Konto ----------

export interface RundgangZeile {
  id: string;
  titel: string;
  ort: string;
  raeume: string[];
  a: Auswertung | null;
}

/** Rundgänge eines Kontos, auf Wunsch mit Zahlen. */
export async function rundgaengeVon(ids: string[], mitZahlen: boolean): Promise<RundgangZeile[]> {
  const liste = await Promise.all(ids.map(async (id) => {
    const d = await ladeObjekt(id);
    if (!d) return null;
    const a = mitZahlen ? await auswerten(id, d.objekt.raeume.length).catch(() => null) : null;
    const ort = [d.objekt.adresse?.stadtteil, d.objekt.adresse?.ort].filter(Boolean).join(", ");
    return { id, titel: t(d.objekt.titel, "de"), ort, raeume: d.objekt.raeume.map((r) => t(r.name, "de")), a };
  }));
  return liste.filter((x): x is RundgangZeile => !!x);
}
