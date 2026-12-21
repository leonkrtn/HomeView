import { alsAdmin } from "@/lib/portal/wache";
import { anfragen, konten } from "@/lib/portal/daten";
import { speicherNichtBereit } from "@/lib/speicher";

export const dynamic = "force-dynamic";

const zelle = (v: string) => {
  // Formeln in Tabellenprogrammen verhindern (=, +, -, @ am Anfang)
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Kontaktliste als CSV (Semikolon, für Excel): alle Anfragen und Konten. */
export async function GET() {
  const nein = await alsAdmin();
  if (nein) return nein;
  try {
    const zeilen = [["Art", "Datum", "Stand", "Firma", "Name", "E-Mail", "Telefon", "Website", "Ort", "Nachricht"]];
    for (const a of await anfragen())
      zeilen.push(["Anfrage", a.erstellt.slice(0, 10), a.stand, a.firma, a.name, a.email, a.telefon, a.website, a.objekt.ort, a.nachricht]);
    for (const k of await konten())
      zeilen.push(["Konto", k.erstellt.slice(0, 10), "", k.firma, k.name, k.email, "", "", "", ""]);
    const csv = "\uFEFF" + zeilen.map((z) => z.map(zelle).join(";")).join("\r\n") + "\r\n";
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="homeview-kontakte-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return speicherNichtBereit(e);
  }
}
