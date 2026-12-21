import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Kopf from "@/components/portal/Kopf";
import Anmelden from "@/components/portal/Anmelden";
import { sitzung, anmeldungEingerichtet } from "@/lib/zugang";

export const metadata: Metadata = { title: "Anmelden", robots: { index: false } };

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== "de") redirect("/de/anmelden");
  const s = await sitzung();
  if (s?.rolle === "admin") redirect("/de/admin");
  if (s?.rolle === "makler") redirect("/de/konto");
  return (
    <main className="portal">
      <Kopf links={[{ href: "/de", text: "Zur Startseite" }]} />
      <div className="p-inhalt p-schmal-seite">
        <h1>Anmelden</h1>
        <p className="p-einleitung">Für Makler mit HomeView-Konto und für die Verwaltung. Ein Konto bekommen Sie, sobald wir Ihre <a href="/de/anfrage">Anfrage</a> angenommen haben.</p>
        {anmeldungEingerichtet() ? <Anmelden /> : <p className="p-hinweis">Die Anmeldung ist auf diesem Server noch nicht eingerichtet (HOMEVIEW_GEHEIMNIS fehlt).</p>}
      </div>
    </main>
  );
}
