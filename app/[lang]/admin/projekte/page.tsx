import type { Metadata } from "next";
import AdminSeite from "@/components/portal/AdminSeite";
import { Projekte } from "@/components/portal/Admin";

export const metadata: Metadata = { title: "Projekte", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return (
    <AdminSeite
      lang={lang}
      pfad="/de/admin/projekte"
      titel="Projekte"
      unter={(v) => `${v.projekte.length} Projekte, ${v.zahlen.projekte} warten auf Sie`}
      inhalt={(v) => <Projekte projekte={v.projekte} rundgaenge={v.rundgaenge} />}
    />
  );
}
