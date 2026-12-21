// Gerüst jeder Seite im Makler-Konto: Anmeldung prüfen, Rahmen mit Seitenleiste.
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Rahmen, { KONTO_NAV } from "./Rahmen";
import { angemeldetesKonto } from "@/lib/portal/wache";
import { einreichungenVon } from "@/lib/portal/daten";
import type { Einreichung, Konto } from "@/lib/portal/typen";

export interface KontoDaten {
  konto: Konto;
  projekte: Einreichung[];
}

/** Lädt Konto und Projekte; ohne Anmeldung zur Anmeldeseite. */
export async function ladeKonto(lang: string, pfad: string): Promise<KontoDaten> {
  if (lang !== "de") redirect(pfad);
  const konto = await angemeldetesKonto().catch(() => null);
  if (!konto) redirect("/de/anmelden");
  return { konto, projekte: await einreichungenVon(konto.id) };
}

export default function KontoSeite({ k, pfad, aktiv, titel, unter, aktionen, zurueck, children }: {
  k: KontoDaten;
  pfad?: string;
  aktiv?: string;
  titel?: ReactNode;
  unter?: ReactNode;
  aktionen?: ReactNode;
  zurueck?: { href: string; text: string };
  children: ReactNode;
}) {
  return (
    <Rahmen
      nav={KONTO_NAV({ entwuerfe: k.projekte.filter((p) => p.stand === "entwurf").length })}
      aktiv={aktiv ?? pfad ?? ""}
      bereich="Ihr Konto"
      wer={{ name: k.konto.name, zusatz: k.konto.firma || k.konto.email }}
      titel={titel}
      unter={unter}
      aktionen={aktionen}
      zurueck={zurueck}
    >
      {children}
    </Rahmen>
  );
}
