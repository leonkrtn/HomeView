import type { Metadata } from "next";
import AdminSeite from "@/components/portal/AdminSeite";
import { Kennzahlen } from "@/components/portal/Rahmen";
import { Hinweise } from "@/components/portal/Admin";
import { datum, datumZeit } from "@/components/portal/api";
import type { Verwaltung } from "@/lib/portal/ansicht";

export const metadata: Metadata = { title: "Verwaltung", robots: { index: false } };
export const dynamic = "force-dynamic";

function Uebersicht({ v }: { v: Verwaltung }) {
  const neu = v.anfragen.filter((a) => a.stand === "neu");
  const eingereicht = v.projekte.filter((p) => p.stand === "eingereicht");
  const inArbeit = v.projekte.filter((p) => p.stand === "in_arbeit");
  const entwuerfe = v.projekte.filter((p) => p.stand === "entwurf");
  const online = v.projekte.filter((p) => p.stand === "online").length;

  const aufgaben = [
    ...eingereicht.map((p) => ({ zeit: p.eingereicht ?? p.erstellt, art: "Projekt eingereicht", wer: p.konto, was: p.titel || "Ohne Titel", href: `/de/admin/projekte?id=${p.id}`, tun: "ZIP laden, Rundgang bauen" })),
    ...neu.map((a) => ({ zeit: a.erstellt, art: "Neue Anfrage", wer: a.firma ? `${a.name}, ${a.firma}` : a.name, was: [a.objekt.ort, a.objekt.wohnflaeche && `${a.objekt.wohnflaeche} m²`].filter(Boolean).join(" · "), href: `/de/admin/anfragen?id=${a.id}`, tun: "Annehmen oder ablehnen" })),
  ].sort((x, y) => x.zeit.localeCompare(y.zeit));

  return (
    <>
      <Hinweise />
      <Kennzahlen werte={[
        { name: "Neue Anfragen", wert: neu.length, href: "/de/admin/anfragen" },
        { name: "Eingereicht", wert: eingereicht.length, href: "/de/admin/projekte" },
        { name: "In Arbeit", wert: inArbeit.length, href: "/de/admin/projekte" },
        { name: "Online", wert: online, href: "/de/admin/projekte" },
        { name: "Konten", wert: v.konten.length, href: "/de/admin/konten" },
      ]} />

      <section className="p-bereich">
        <h2>Zu erledigen</h2>
        {aufgaben.length === 0 ? <p className="p-leer">Nichts offen. Neue Anfragen und eingereichte Projekte erscheinen hier, die älteste zuerst.</p> : (
          <div className="p-tabelle-rahmen">
            <table className="p-tabelle">
              <thead><tr><th>Was</th><th>Von</th><th>Objekt</th><th>Seit</th><th>Nächster Schritt</th></tr></thead>
              <tbody>
                {aufgaben.map((x) => (
                  <tr key={x.href}>
                    <td><a className="p-zeilenknopf" href={x.href}>{x.art}</a></td>
                    <td>{x.wer}</td>
                    <td>{x.was}</td>
                    <td className="p-nowrap">{datumZeit(x.zeit)}</td>
                    <td className="p-leise">{x.tun}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {inArbeit.length > 0 && (
        <section className="p-bereich">
          <h2>In Arbeit</h2>
          <div className="p-tabelle-rahmen">
            <table className="p-tabelle">
              <thead><tr><th>Projekt</th><th>Makler</th><th>Eingereicht</th></tr></thead>
              <tbody>
                {inArbeit.map((p) => (
                  <tr key={p.id}>
                    <td><a className="p-zeilenknopf" href={`/de/admin/projekte?id=${p.id}`}>{p.titel || "Ohne Titel"}</a><span className="p-zelle-unter">{p.ort}</span></td>
                    <td>{p.konto}</td>
                    <td className="p-nowrap">{datum(p.eingereicht)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="p-bereich">
        <h2>Entwürfe der Makler</h2>
        <p className="p-leise">Projekte, die noch ausgefüllt werden. Wer lange nichts ändert, braucht vielleicht Hilfe.</p>
        {entwuerfe.length === 0 ? <p className="p-leer">Keine offenen Entwürfe.</p> : (
          <div className="p-tabelle-rahmen">
            <table className="p-tabelle">
              <thead><tr><th>Projekt</th><th>Makler</th><th className="p-zahl">Räume</th><th className="p-zahl">Fotos</th><th>Video</th><th>Zuletzt geändert</th></tr></thead>
              <tbody>
                {entwuerfe.map((p) => (
                  <tr key={p.id}>
                    <td><a className="p-zeilenknopf" href={`/de/admin/projekte?id=${p.id}`}>{p.titel || "Ohne Titel"}</a><span className="p-zelle-unter">{p.ort}</span></td>
                    <td>{p.konto}</td>
                    <td className="p-zahl">{p.raeume}</td>
                    <td className="p-zahl">{p.fotos}</td>
                    <td>{p.video ? "ja" : <span className="p-leise">fehlt</span>}</td>
                    <td className="p-nowrap">{datumZeit(p.geaendert ?? p.erstellt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export default async function Seite({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  return (
    <AdminSeite
      lang={lang}
      pfad="/de/admin"
      titel="Übersicht"
      unter={(v) => {
        const n = v.zahlen.anfragen + v.zahlen.projekte;
        return n === 0 ? "Nichts wartet auf Sie." : `${n} ${n === 1 ? "Eintrag wartet" : "Einträge warten"} auf Sie.`;
      }}
      inhalt={(v) => <Uebersicht v={v} />}
    />
  );
}
