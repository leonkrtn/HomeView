// Rahmen für Makler-Konto und Verwaltung: Seitenleiste links, Seitenkopf mit Titel und
// Hauptaktion, darunter der Inhalt. Am Handy wird die Leiste zur Kopfzeile.
import type { ReactNode } from "react";
import Logo from "@/components/Logo";
import Abmelden from "./Abmelden";

export interface Punkt {
  href: string;
  text: string;
  /** Kleine Zahl rechts, z. B. neue Anfragen. */
  zahl?: number;
}

export const ADMIN_NAV = (z: { anfragen?: number; projekte?: number } = {}): Punkt[] => [
  { href: "/de/admin", text: "Übersicht" },
  { href: "/de/admin/anfragen", text: "Anfragen", zahl: z.anfragen },
  { href: "/de/admin/projekte", text: "Projekte", zahl: z.projekte },
  { href: "/de/admin/konten", text: "Konten" },
];

export const KONTO_NAV = (z: { entwuerfe?: number } = {}): Punkt[] => [
  { href: "/de/konto", text: "Übersicht" },
  { href: "/de/konto/rundgaenge", text: "Rundgänge" },
  { href: "/de/konto/projekte", text: "Projekte", zahl: z.entwuerfe },
  { href: "/de/konto/zugang", text: "Zugang" },
];

export default function Rahmen({ nav, aktiv, wer, bereich, titel, unter, aktionen, zurueck, children }: {
  nav: Punkt[];
  aktiv: string;
  wer: { name: string; zusatz?: string };
  bereich: string;
  /** Ohne Titel kein Seitenkopf; die Seite bringt dann ihren eigenen mit. */
  titel?: ReactNode;
  unter?: ReactNode;
  aktionen?: ReactNode;
  zurueck?: { href: string; text: string };
  children: ReactNode;
}) {
  return (
    <div className="app portal">
      <aside className="app-leiste">
        <a className="app-marke" href="/de" aria-label="HomeView, Startseite"><Logo /></a>
        <p className="app-bereich">{bereich}</p>
        <nav aria-label={bereich}>
          {nav.map((p) => (
            <a key={p.href} href={p.href} aria-current={p.href === aktiv ? "page" : undefined}>
              <span>{p.text}</span>
              {!!p.zahl && <span className="app-zahl">{p.zahl}</span>}
            </a>
          ))}
        </nav>
        <div className="app-wer">
          <p><strong>{wer.name}</strong>{wer.zusatz && <span>{wer.zusatz}</span>}</p>
          <Abmelden />
        </div>
      </aside>
      <main className="app-haupt">
        {titel !== undefined && <header className="app-kopf">
          <div>
            {zurueck && <p className="app-zurueck"><a href={zurueck.href}>{zurueck.text}</a></p>}
            <h1>{titel}</h1>
            {unter && <div className="app-unter">{unter}</div>}
          </div>
          {aktionen && <div className="app-aktionen">{aktionen}</div>}
        </header>}
        {children}
      </main>
    </div>
  );
}

/** Kennzahlen in einer Reihe, jede mit Linie oben. Mit href wird die Zahl zum Link. */
export function Kennzahlen({ werte }: { werte: { name: string; wert: ReactNode; href?: string; unter?: string }[] }) {
  return (
    <div className="p-kennzahlen">
      {werte.map((w) => {
        const inhalt = (
          <>
            <span className="p-kz-name">{w.name}</span>
            <span className="p-kz-wert">{w.wert}</span>
            {w.unter && <span className="p-kz-unter">{w.unter}</span>}
          </>
        );
        return w.href ? <a key={w.name} href={w.href}>{inhalt}</a> : <div key={w.name}>{inhalt}</div>;
      })}
    </div>
  );
}
