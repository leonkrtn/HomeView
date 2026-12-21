// Kopfzeile für Anfrage, Anmeldung, Makler-Konto und Admin.
import Logo from "@/components/Logo";
import Abmelden from "./Abmelden";

export default function Kopf({ s = "de", rolle, links = [] }: { s?: string; rolle?: "admin" | "makler"; links?: { href: string; text: string }[] }) {
  return (
    <header className="p-kopf">
      <a href={`/${s}`} aria-label="HomeView, Startseite"><Logo /></a>
      <nav>
        {links.map((l) => <a key={l.href} href={l.href}>{l.text}</a>)}
        {rolle && <Abmelden />}
      </nav>
    </header>
  );
}
