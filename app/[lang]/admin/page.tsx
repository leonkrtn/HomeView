import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Kopf from "@/components/portal/Kopf";
import Admin, { type ProjektZeile } from "@/components/portal/Admin";
import { sitzung } from "@/lib/zugang";
import { anfragen, einreichungen, konten, ohneHash, dateienMitStand } from "@/lib/portal/daten";
import { alleObjekte } from "@/lib/objekte";

export const metadata: Metadata = { title: "Verwaltung", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== "de") redirect("/de/admin");
  if ((await sitzung())?.rolle !== "admin") redirect("/de/anmelden");

  let inhalt: React.ReactNode;
  try {
    const [a, e, k, objekte] = await Promise.all([anfragen(), einreichungen(), konten(), alleObjekte()]);
    const namen = new Map(k.map((x) => [x.id, x.firma ? `${x.name}, ${x.firma}` : x.name]));
    const projekte: ProjektZeile[] = await Promise.all(e.map(async (x) => {
      const d = await dateienMitStand(x);
      return {
        id: x.id, titel: x.daten.titel, ort: x.daten.adresse.ort, kontoId: x.kontoId, konto: namen.get(x.kontoId) ?? "Konto gelöscht",
        stand: x.stand, erstellt: x.erstellt, eingereicht: x.eingereicht, objektId: x.objektId,
        dateien: d.length, bytes: d.reduce((n, y) => n + y.empfangen, 0), offen: d.filter((y) => y.empfangen < y.groesse).length,
        video: d.some((y) => y.art === "video" && y.empfangen === y.groesse),
      };
    }));
    // Erst die eingereichten, dann der Rest
    const rang = { eingereicht: 0, in_arbeit: 1, entwurf: 2, online: 3 } as const;
    projekte.sort((p, q) => rang[p.stand] - rang[q.stand]);
    inhalt = (
      <Admin
        anfragen={a}
        projekte={projekte}
        konten={k.map(ohneHash)}
        rundgaenge={objekte.map((o) => ({ id: o.objekt.id, titel: o.objekt.titel.de }))}
      />
    );
  } catch (err) {
    console.error("[admin]", err);
    inhalt = <p className="p-hinweis">Der Speicher ist nicht erreichbar. Auf Vercel braucht es einen eigenen Speicher, siehe README unter „Einreichungen“.</p>;
  }

  return (
    <main className="portal">
      <Kopf rolle="admin" links={[{ href: "/de", text: "Startseite" }]} />
      <div className="p-inhalt">
        <h1>Verwaltung</h1>
        {inhalt}
      </div>
    </main>
  );
}
