import type { Metadata } from "next";
import Verwaltung from "@/components/Verwaltung";

export const metadata: Metadata = { title: "Verwaltung", robots: { index: false } };

export default function Seite() {
  return (
    <main className="verwaltung">
      <h1>Besichtigungen verwalten</h1>
      <p className="leise">Termine, Sprechzeiten und Schnittstellen für Makler.</p>
      <Verwaltung />
    </main>
  );
}
