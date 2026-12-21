// Prüfungen für Route-Handler und Seiten: Wer ist angemeldet, darf er das? Nur auf dem Server.
import { sitzung, vonHier, nichtErlaubt, fremdeHerkunft } from "@/lib/zugang";
import { konto as ladeKonto, einreichung as ladeEinreichung } from "./daten";
import type { Konto, Einreichung } from "./typen";

/** Admin angemeldet? Bei ändernden Anfragen zusätzlich: von der eigenen Seite? */
export async function alsAdmin(req?: Request): Promise<Response | null> {
  if (req && req.method !== "GET" && !vonHier(req)) return fremdeHerkunft();
  const s = await sitzung();
  return s?.rolle === "admin" ? null : nichtErlaubt();
}

/** Angemeldeter Makler mit gültigem Konto, sonst null. */
export async function angemeldetesKonto(): Promise<Konto | null> {
  const s = await sitzung();
  if (s?.rolle !== "makler") return null;
  const k = await ladeKonto(s.id);
  return k && k.version === s.v ? k : null;
}

export async function alsMakler(req: Request): Promise<{ konto: Konto } | { antwort: Response }> {
  if (req.method !== "GET" && !vonHier(req)) return { antwort: fremdeHerkunft() };
  const konto = await angemeldetesKonto();
  return konto ? { konto } : { antwort: nichtErlaubt() };
}

/** Einreichung, die zu diesem Konto gehört. */
export async function eigeneEinreichung(konto: Konto, id: string): Promise<Einreichung | null> {
  const e = await ladeEinreichung(id);
  return e && e.kontoId === konto.id ? e : null;
}

/** Bis der Admin anfängt, darf der Makler noch ändern. */
export const aenderbar = (e: Einreichung) => e.stand === "entwurf" || e.stand === "eingereicht";

export const nichtGefunden = () => Response.json({ fehler: "Nicht gefunden" }, { status: 404 });
export const gesperrt = () => Response.json({ fehler: "Dieses Projekt ist schon in Arbeit und lässt sich nicht mehr ändern." }, { status: 409 });
