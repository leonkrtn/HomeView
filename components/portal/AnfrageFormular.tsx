"use client";
// Erste Anfrage eines Maklers: Kontakt und ein paar Eckdaten zum Objekt, noch keine Dateien.
import { useState } from "react";
import { sende } from "./api";

const TEXT = {
  de: {
    kontakt: "Ihre Kontaktdaten",
    firma: "Firma",
    name: "Name",
    email: "E-Mail",
    telefon: "Telefon",
    website: "Website",
    objekt: "Zum Objekt",
    art: "Angebot",
    kauf: "Kauf",
    miete: "Miete",
    ort: "Ort",
    wohnflaeche: "Wohnfläche in m²",
    zimmer: "Zimmer",
    nachricht: "Nachricht",
    nachrichtHilfe: "Was für ein Objekt ist es, und bis wann soll der Rundgang online sein?",
    pflicht: "Pflichtfeld",
    senden: "Anfrage senden",
    sendet: "Wird gesendet …",
    datenschutz: "Wir nutzen Ihre Angaben nur, um uns wegen dieser Anfrage bei Ihnen zu melden.",
    dankeTitel: "Danke, Ihre Anfrage ist da.",
    danke: "Wir melden uns in den nächsten Tagen. Passt das Objekt, bekommen Sie ein Konto bei HomeView. Dort laden Sie Video, Fotos und die Angaben zu den Räumen hoch und sehen später den Link und die Aufrufe Ihrer Rundgänge.",
  },
  en: {
    kontakt: "Your contact details",
    firma: "Company",
    name: "Name",
    email: "Email",
    telefon: "Phone",
    website: "Website",
    objekt: "About the property",
    art: "Listing",
    kauf: "For sale",
    miete: "For rent",
    ort: "Town",
    wohnflaeche: "Living space in m²",
    zimmer: "Rooms",
    nachricht: "Message",
    nachrichtHilfe: "What kind of property is it, and when should the tour be online?",
    pflicht: "Required",
    senden: "Send enquiry",
    sendet: "Sending …",
    datenschutz: "We only use your details to get back to you about this enquiry.",
    dankeTitel: "Thank you, we have your enquiry.",
    danke: "We will get back to you within the next few days. If the property is a fit, you get a HomeView account. There you upload the video, photos and room details, and later see the link and the views of your tours.",
  },
};

export default function AnfrageFormular({ s }: { s: "de" | "en" }) {
  const w = TEXT[s];
  const [stand, setStand] = useState<"offen" | "sendet" | "fertig">("offen");
  const [fehler, setFehler] = useState("");

  if (stand === "fertig")
    return (
      <div className="p-danke" role="status">
        <h2>{w.dankeTitel}</h2>
        <p>{w.danke}</p>
      </div>
    );

  return (
    <form
      className="p-formular"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const g = (k: string) => String(f.get(k) ?? "");
        setStand("sendet");
        setFehler("");
        try {
          await sende("/api/anfrage", "POST", {
            firma: g("firma"), name: g("name"), email: g("email"), telefon: g("telefon"), website: g("website"),
            objekt: { art: g("art"), ort: g("ort"), wohnflaeche: g("wohnflaeche"), zimmer: g("zimmer") },
            nachricht: g("nachricht"),
            webseite2: g("webseite2"),
          });
          setStand("fertig");
        } catch (err) {
          setFehler((err as Error).message);
          setStand("offen");
        }
      }}
    >
      <fieldset className="p-abschnitt">
        <legend>{w.kontakt}</legend>
        <div className="p-raster">
          <label className="p-feld"><span>{w.name} <i>{w.pflicht}</i></span><input name="name" required autoComplete="name" maxLength={100} /></label>
          <label className="p-feld"><span>{w.firma}</span><input name="firma" autoComplete="organization" maxLength={120} /></label>
          <label className="p-feld"><span>{w.email} <i>{w.pflicht}</i></span><input name="email" type="email" required autoComplete="email" maxLength={160} /></label>
          <label className="p-feld"><span>{w.telefon}</span><input name="telefon" type="tel" autoComplete="tel" maxLength={40} /></label>
          <label className="p-feld p-breit"><span>{w.website}</span><input name="website" type="url" inputMode="url" placeholder="https://" maxLength={300} /></label>
        </div>
      </fieldset>

      <fieldset className="p-abschnitt">
        <legend>{w.objekt}</legend>
        <div className="p-raster">
          <div className="p-feld">
            <span>{w.art}</span>
            <div className="p-wahl">
              <label><input type="radio" name="art" value="kauf" defaultChecked /> {w.kauf}</label>
              <label><input type="radio" name="art" value="miete" /> {w.miete}</label>
            </div>
          </div>
          <label className="p-feld"><span>{w.ort}</span><input name="ort" maxLength={80} /></label>
          <label className="p-feld"><span>{w.wohnflaeche}</span><input name="wohnflaeche" inputMode="decimal" maxLength={20} /></label>
          <label className="p-feld"><span>{w.zimmer}</span><input name="zimmer" inputMode="decimal" maxLength={10} /></label>
          <label className="p-feld p-breit">
            <span>{w.nachricht}</span>
            <textarea name="nachricht" rows={5} maxLength={3000} placeholder={w.nachrichtHilfe} />
          </label>
        </div>
        {/* Für Menschen unsichtbar, gegen Formular-Programme */}
        <label className="p-versteckt" aria-hidden="true">Website 2<input name="webseite2" tabIndex={-1} autoComplete="off" /></label>
      </fieldset>

      {fehler && <p className="p-fehler" role="alert">{fehler}</p>}
      <div className="p-zeile">
        <button className="p-knopf" disabled={stand === "sendet"}>{stand === "sendet" ? w.sendet : w.senden}</button>
        <p className="p-leise">{w.datenschutz}</p>
      </div>
    </form>
  );
}
