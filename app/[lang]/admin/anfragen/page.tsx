import type { Metadata } from "next";
import AdminSeite from "@/components/portal/AdminSeite";
import { Anfragen } from "@/components/portal/Admin";

export const metadata: Metadata = { title: "Anfragen", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return (
    <AdminSeite
      lang={lang}
      pfad="/de/admin/anfragen"
      titel="Anfragen"
      unter={(v) => `${v.anfragen.length} Anfragen über das Formular, ${v.zahlen.anfragen} davon neu`}
      aktionen={<a className="p-knopf zweit klein" href="/api/admin/kontakte">Kontaktliste als CSV</a>}
      inhalt={(v) => <Anfragen anfragen={v.anfragen} />}
    />
  );
}
