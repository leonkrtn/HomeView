// Gerüst jeder Seite der Verwaltung: Anmeldung prüfen, Daten laden, Rahmen mit Seitenleiste.
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Rahmen, { ADMIN_NAV } from "./Rahmen";
import { sitzung } from "@/lib/zugang";
import { verwaltung, type Verwaltung } from "@/lib/portal/ansicht";

export default async function AdminSeite({ lang, pfad, titel, unter, aktionen, inhalt }: {
  lang: string;
  pfad: string;
  titel: string;
  unter?: (v: Verwaltung) => ReactNode;
  aktionen?: ReactNode;
  inhalt: (v: Verwaltung) => ReactNode;
}) {
  if (lang !== "de") redirect(pfad);
  if ((await sitzung())?.rolle !== "admin") redirect("/de/anmelden");

  let v: Verwaltung | null = null;
  try {
    v = await verwaltung();
  } catch (err) {
    console.error("[admin]", err);
  }
  return (
    <Rahmen
      nav={ADMIN_NAV(v?.zahlen)}
      aktiv={pfad}
      bereich="Verwaltung"
      wer={{ name: "Admin" }}
      titel={titel}
      unter={v && unter?.(v)}
      aktionen={v && aktionen}
    >
      {v ? inhalt(v) : (
        <p className="p-hinweis">
          Der Speicher ist nicht erreichbar. Auf Vercel braucht es Supabase als Speicher, siehe README unter „Speicher“.
        </p>
      )}
    </Rahmen>
  );
}
