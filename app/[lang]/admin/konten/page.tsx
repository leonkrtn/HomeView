import type { Metadata } from "next";
import AdminSeite from "@/components/portal/AdminSeite";
import { Konten } from "@/components/portal/Admin";

export const metadata: Metadata = { title: "Konten", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return (
    <AdminSeite
      lang={lang}
      pfad="/de/admin/konten"
      titel="Konten"
      unter={() => "Zugänge der Makler. Jedes Konto sieht nur seine eigenen Projekte und Rundgänge."}
      aktionen={<a className="p-knopf klein" href="/de/admin/konten?neu=1">Konto anlegen</a>}
      inhalt={(v) => (
        <Konten
          konten={v.konten}
          rundgaenge={v.rundgaenge}
          projekte={v.projekte.map(({ id, titel, kontoId, stand }) => ({ id, titel, kontoId, stand }))}
        />
      )}
    />
  );
}
