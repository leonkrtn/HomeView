import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { termineAn } from "@/lib/funktionen";
import Verwaltung from "@/components/Verwaltung";
import Logo from "@/components/Logo";
import type { Sprache } from "@/lib/objekt";

export const metadata: Metadata = { title: { absolute: "Verwaltung · HomeView" }, robots: { index: false } };

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  // Im ersten Schritt gibt es keine Verwaltung (Schalter in lib/funktionen.ts)
  if (!termineAn) notFound();
  const { lang } = await params;
  const s = lang as Sprache;
  return (
    <main className="verwaltung">
      <header className="verwaltung-kopf">
        <a href={`/${s}`} aria-label="HomeView"><Logo /></a>
        <a href={`/${s}`}>{s === "de" ? "Alle Rundgänge" : "All tours"}</a>
      </header>
      <h1>Besichtigungen verwalten</h1>
      <p className="leise">Termine, Sprechzeiten und Schnittstellen für Makler.</p>
      <Verwaltung />
    </main>
  );
}
