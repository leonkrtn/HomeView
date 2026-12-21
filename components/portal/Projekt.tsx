"use client";
// Formular eines Projekts im Makler-Konto: alle Angaben für objekt.json, Video, Fotos je Raum,
// Logo und Unterlagen. Speichert von selbst; Dateien gehen in Stücken hoch und lassen sich nach
// einem Abbruch fortsetzen.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  type Einreichung, type EinreichungDaten, type DateiStand, type DateiArt, type Stand, type WegEingabe,
  STAND_TEXT, STUECK, fehlendes, kurzId, zahlAus,
} from "@/lib/portal/typen";
import { sende, datumZeit, groesse } from "./api";

type Props = { einreichung: Omit<Einreichung, "dateien"> & { dateien: DateiStand[] } };

const warte = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- Eingabefelder ----------

function Feld({ l, v, s, hilfe, breit, zeilen, typ = "text", zahl, max, platzhalter }: {
  l: string; v: string; s: (x: string) => void; hilfe?: string; breit?: boolean; zeilen?: number;
  typ?: string; zahl?: boolean; max?: number; platzhalter?: string;
}) {
  return (
    <label className={breit ? "p-feld p-breit" : "p-feld"}>
      <span>{l}</span>
      {zeilen
        ? <textarea value={v} rows={zeilen} maxLength={max} placeholder={platzhalter} onChange={(e) => s(e.target.value)} />
        : <input type={typ} value={v} maxLength={max} placeholder={platzhalter} inputMode={zahl ? "decimal" : undefined} onChange={(e) => s(e.target.value)} />}
      {hilfe && <small>{hilfe}</small>}
    </label>
  );
}

function Abschnitt({ id, titel, text, children }: { id: string; titel: string; text?: ReactNode; children: ReactNode }) {
  return (
    <section className="p-abschnitt" id={id}>
      <h2>{titel}</h2>
      {text && <p className="p-leise p-einleitung">{text}</p>}
      {children}
    </section>
  );
}

// ---------- Abschnitte ----------

const ABSCHNITTE = [
  { id: "objekt", text: "Objekt" },
  { id: "angebot", text: "Preis und Daten" },
  { id: "video", text: "Video" },
  { id: "raeume", text: "Stockwerke und Räume" },
  { id: "makler", text: "Ansprechpartner" },
  { id: "unterlagen", text: "Unterlagen" },
  { id: "einreichen", text: "Einreichen" },
];

/** Zu welchem Abschnitt gehört ein Eintrag aus fehlendes()? */
function abschnittVon(f: string) {
  if (/^Titel|^Postleitzahl/.test(f)) return "objekt";
  if (/Kaufpreis|Kaltmiete|Wohnfläche|Zimmerzahl/.test(f)) return "angebot";
  if (/^Video|^Uploads/.test(f)) return "video";
  if (/^Ansprechpartner/.test(f)) return "makler";
  return "raeume";
}

// ---------- Formular ----------

export default function Projekt({ einreichung: e0 }: Props) {
  const id = e0.id;
  const [daten, setDaten] = useState<EinreichungDaten>(e0.daten);
  const [dateien, setDateien] = useState<DateiStand[]>(e0.dateien);
  const [stand, setStand] = useState<Stand>(e0.stand);
  const [speicher, setSpeicher] = useState<{ art: "ok" | "laeuft" | "offen" | "fehler"; text: string }>({ art: "ok", text: `Gespeichert ${datumZeit(e0.geaendert)}` });
  const [fehlerDatei, setFehlerDatei] = useState<Record<string, string>>({});
  const [vorschau, setVorschau] = useState<Record<string, string>>({});
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string; liste?: string[] } | null>(null);
  const [aktiv, setAktiv] = useState(0); // laufende Uploads
  const gesperrt = stand === "in_arbeit" || stand === "online";

  // ---------- Speichern ----------
  const erstesMal = useRef(true);
  const timer = useRef<number>(0);
  const letzte = useRef(daten);
  letzte.current = daten;

  const speichere = useCallback(async () => {
    window.clearTimeout(timer.current);
    setSpeicher({ art: "laeuft", text: "Speichert …" });
    try {
      const r = await sende<{ geaendert: string }>(`/api/konto/einreichungen/${id}`, "PUT", { daten: letzte.current });
      setSpeicher({ art: "ok", text: `Gespeichert ${datumZeit(r.geaendert)}` });
      return true;
    } catch (e) {
      setSpeicher({ art: "fehler", text: `Nicht gespeichert: ${(e as Error).message}` });
      return false;
    }
  }, [id]);

  useEffect(() => {
    if (erstesMal.current) { erstesMal.current = false; return; }
    if (gesperrt) return;
    setSpeicher({ art: "offen", text: "Ungespeicherte Änderungen" });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(speichere, 1200);
  }, [daten, speichere, gesperrt]);

  const aendere = (fn: (d: EinreichungDaten) => void) =>
    setDaten((alt) => { const neu = structuredClone(alt); fn(neu); return neu; });

  // ---------- Uploads ----------
  const schlange = useRef<{ d: DateiStand; f: File }[]>([]);
  const laeuft = useRef(false);

  const setzeEmpfangen = (dId: string, empfangen: number) =>
    setDateien((l) => l.map((x) => (x.id === dId ? { ...x, empfangen } : x)));

  const ladeHoch = async (d: DateiStand, f: File) => {
    const url = `/api/konto/einreichungen/${id}/dateien/${d.id}`;
    let versatz = 0;
    try {
      const st = await sende<{ empfangen: number }>(url, "GET");
      versatz = st.empfangen;
    } catch { /* neu: bei 0 anfangen */ }
    let versuche = 0;
    while (versatz < f.size) {
      const stueck = f.slice(versatz, Math.min(f.size, versatz + STUECK));
      let r: Response;
      try {
        r = await fetch(url, { method: "PUT", headers: { "X-Versatz": String(versatz), "Content-Type": "application/octet-stream" }, body: stueck });
      } catch {
        if (++versuche > 5) throw new Error("Keine Verbindung. Datei erneut wählen, um fortzusetzen.");
        await warte(1000 * 2 ** versuche);
        continue;
      }
      const x = (await r.json().catch(() => ({}))) as { empfangen?: number; fehler?: string };
      if (r.ok && typeof x.empfangen === "number") {
        versatz = x.empfangen;
        versuche = 0;
        setzeEmpfangen(d.id, versatz);
        continue;
      }
      if (r.status === 409 && typeof x.empfangen === "number" && x.fehler === "Versatz stimmt nicht") { versatz = x.empfangen; continue; }
      if (r.status >= 500 && ++versuche <= 5) { await warte(1000 * 2 ** versuche); continue; }
      throw new Error(x.fehler || `Fehler ${r.status}`);
    }
  };

  const arbeite = async () => {
    if (laeuft.current) return;
    laeuft.current = true;
    while (schlange.current.length) {
      const { d, f } = schlange.current[0];
      setAktiv(schlange.current.length);
      try {
        await ladeHoch(d, f);
        setFehlerDatei((x) => { const y = { ...x }; delete y[d.id]; return y; });
      } catch (e) {
        setFehlerDatei((x) => ({ ...x, [d.id]: (e as Error).message }));
      }
      schlange.current.shift();
    }
    setAktiv(0);
    laeuft.current = false;
  };

  /** Dateien anmelden und hochladen. Video, Logo, Porträt ersetzen das bisherige. */
  const fuegeHinzu = async (art: DateiArt, files: FileList | null, raum?: string) => {
    // Sofort kopieren: Die FileList leert sich, sobald das Feld zurückgesetzt wird
    const liste = Array.from(files ?? []);
    if (!liste.length) return;
    setMeldung(null);
    if (art === "foto" && raum) await speichere(); // Raum muss gespeichert sein
    for (const f of liste) {
      try {
        const r = await sende<{ datei: DateiStand }>(`/api/konto/einreichungen/${id}/dateien`, "POST", { art, raum, name: f.name, typ: f.type, groesse: f.size });
        const d = r.datei;
        setDateien((l) => [...(art === "video" || art === "logo" || art === "portrait" ? l.filter((x) => x.art !== art) : l), d]);
        if (f.type.startsWith("image/") && !/heic|heif/.test(f.type)) {
          const u = URL.createObjectURL(f);
          setVorschau((v) => ({ ...v, [d.id]: u }));
        }
        schlange.current.push({ d, f });
      } catch (e) {
        setMeldung({ ok: false, text: `${f.name}: ${(e as Error).message}` });
      }
    }
    arbeite();
  };

  const fortsetzen = (d: DateiStand, files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    if (f.size !== d.groesse) return setFehlerDatei((x) => ({ ...x, [d.id]: "Das ist nicht dieselbe Datei (Größe weicht ab)." }));
    schlange.current.push({ d, f });
    arbeite();
  };

  const entferne = async (d: DateiStand) => {
    schlange.current = schlange.current.filter((x) => x.d.id !== d.id || x === schlange.current[0]);
    try {
      await sende(`/api/konto/einreichungen/${id}/dateien/${d.id}`, "DELETE");
      setDateien((l) => l.filter((x) => x.id !== d.id));
    } catch (e) {
      setMeldung({ ok: false, text: (e as Error).message });
    }
  };

  // Nicht aus Versehen gehen, solange etwas hochlädt
  useEffect(() => {
    const warn = (ev: BeforeUnloadEvent) => { if (laeuft.current || speicher.art === "offen") { ev.preventDefault(); } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [speicher.art]);

  // ---------- Einreichen ----------
  const fehlt = useMemo(() => fehlendes(daten, dateien), [daten, dateien]);
  const einreichen = async () => {
    setMeldung(null);
    if (!(await speichere())) return;
    try {
      await sende(`/api/konto/einreichungen/${id}/einreichen`, "POST");
      setStand("eingereicht");
      setMeldung({ ok: true, text: "Eingereicht. Wir sehen uns alles an und melden uns, sobald wir anfangen. Bis dahin können Sie hier noch ändern." });
    } catch (e) {
      const x = (e as Error & { antwort?: { fehlt?: string[] } }).antwort;
      setMeldung({ ok: false, text: (e as Error).message, liste: x?.fehlt });
    }
  };
  const verwerfen = async () => {
    if (!confirm("Diesen Entwurf mit allen hochgeladenen Dateien löschen?")) return;
    try {
      await sende(`/api/konto/einreichungen/${id}`, "DELETE");
      window.location.href = "/de/konto/projekte";
    } catch (e) {
      setMeldung({ ok: false, text: (e as Error).message });
    }
  };

  // ---------- Abschnitt, der gerade zu sehen ist ----------
  const [sichtbar, setSichtbar] = useState<string>(ABSCHNITTE[0].id);
  useEffect(() => {
    const beob = new IntersectionObserver((eintraege) => {
      const oben = eintraege.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (oben) setSichtbar(oben.target.id);
    }, { rootMargin: "-15% 0px -70% 0px" });
    for (const a of ABSCHNITTE) {
      const el = document.getElementById(a.id);
      if (el) beob.observe(el);
    }
    return () => beob.disconnect();
  }, []);

  // ---------- Teile ----------
  const d = daten;
  const geschossName = (gid: string) => d.geschosse.find((g) => g.id === gid)?.name || "";

  const dateiZeile = (x: DateiStand, mitBild = false) => {
    const fertig = x.empfangen >= x.groesse;
    const anteil = Math.floor((x.empfangen / x.groesse) * 100);
    const bild = vorschau[x.id] ?? (fertig && /^image\/(jpeg|png|webp|avif)$/.test(x.typ) ? `/api/konto/einreichungen/${id}/dateien/${x.id}?ansehen=1` : null);
    const laedt = schlange.current.some((q) => q.d.id === x.id);
    return (
      <li key={x.id} className="p-datei">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {mitBild && (bild ? <img src={bild} alt="" /> : <span className="p-datei-ohne" aria-hidden="true" />)}
        <span className="p-datei-name">
          {x.name}
          <small>
            {groesse(x.groesse)}
            {fertig ? "" : laedt ? ` · lädt ${anteil} %` : ` · unterbrochen bei ${anteil} %`}
          </small>
          {!fertig && <span className="p-balken" aria-hidden="true"><span style={{ transform: `scaleX(${x.empfangen / x.groesse})` }} /></span>}
          {fehlerDatei[x.id] && <small className="p-fehler">{fehlerDatei[x.id]}</small>}
        </span>
        {!gesperrt && (
          <span className="p-datei-aktionen">
            {!fertig && !laedt && (
              <label className="p-textknopf">
                Fortsetzen
                <input type="file" hidden onChange={(e) => { fortsetzen(x, e.target.files); e.target.value = ""; }} />
              </label>
            )}
            <button type="button" className="p-textknopf leise" onClick={() => entferne(x)}>Entfernen</button>
          </span>
        )}
      </li>
    );
  };

  const auswahl = (text: string, art: DateiArt, annehmen: string, mehrere = false, raum?: string) =>
    !gesperrt && (
      <label className="p-knopf zweit klein p-auswahl">
        {text}
        <input type="file" accept={annehmen} multiple={mehrere} hidden onChange={(e) => { fuegeHinzu(art, e.target.files, raum); e.target.value = ""; }} />
      </label>
    );

  const video = dateien.filter((x) => x.art === "video");
  const logo = dateien.filter((x) => x.art === "logo");
  const portrait = dateien.filter((x) => x.art === "portrait");
  const unterlagen = dateien.filter((x) => x.art === "unterlage");
  const angebot = d.angebot;
  const istKauf = angebot.art === "kauf";

  const verschiebe = (i: number, um: number) => aendere((x) => {
    const j = i + um;
    if (j < 0 || j >= x.raeume.length) return;
    [x.raeume[i], x.raeume[j]] = [x.raeume[j], x.raeume[i]];
  });
  const entferneRaum = async (i: number) => {
    const r = d.raeume[i];
    const fotos = dateien.filter((x) => x.art === "foto" && x.raum === r.id);
    if (!confirm(`„${r.name || `Raum ${i + 1}`}“${fotos.length ? ` mit ${fotos.length} Fotos` : ""} entfernen?`)) return;
    for (const f of fotos) await entferne(f);
    aendere((x) => { x.raeume.splice(i, 1); });
  };

  return (
    <div className="p-projekt">
      <header className="app-kopf">
        <div>
          <p className="app-zurueck"><a href="/de/konto/projekte">Projekte</a></p>
          <h1>{d.titel || "Neues Projekt"}</h1>
          <div className="app-unter">
            <span className="p-stand" data-stand={stand}>{STAND_TEXT[stand]}</span>
            {!gesperrt && (
              <span className={`p-speicher ${speicher.art}`} role="status" aria-live="polite">
                {aktiv > 0 ? `${aktiv} Datei${aktiv > 1 ? "en" : ""} in der Warteschlange · ` : ""}{speicher.text}
              </span>
            )}
          </div>
        </div>
        {!gesperrt && (
          <div className="app-aktionen">
            <a className="p-knopf klein" href="#einreichen">{fehlt.length ? `Noch ${fehlt.length} offen` : stand === "eingereicht" ? "Eingereicht" : "Zum Einreichen"}</a>
          </div>
        )}
      </header>

      {gesperrt && (
        <p className="p-hinweis">
          {stand === "online" ? "Dieses Projekt ist online." : "Wir arbeiten gerade an diesem Rundgang."} Änderungen sind hier nicht mehr möglich. Schreiben Sie uns, wenn noch etwas anders sein soll.
        </p>
      )}

      <div className="p-formular-raster">
      <nav className="p-abschnitte" aria-label="Abschnitte">
        {ABSCHNITTE.map((a) => {
          const n = gesperrt ? 0 : fehlt.filter((f) => abschnittVon(f) === a.id).length;
          return (
            <a key={a.id} href={`#${a.id}`} aria-current={sichtbar === a.id ? "location" : undefined}>
              <span>{a.text}</span>
              {n > 0 && <span className="p-fehlt-zahl">{n} offen</span>}
            </a>
          );
        })}
      </nav>
      <div className="p-formular-inhalt">

      <fieldset className="p-ohne-rahmen" disabled={gesperrt}>
        <Abschnitt id="objekt" titel="Objekt" text="Diese Texte stehen auf der Startseite des Rundgangs.">
          <div className="p-raster">
            <Feld breit l="Titel" v={d.titel} s={(v) => aendere((x) => { x.titel = v; })} max={140} platzhalter="Helle Dreizimmerwohnung mit Südbalkon" />
            <Feld breit l="Ein Satz zum Objekt" v={d.kurz} s={(v) => aendere((x) => { x.kurz = v; })} max={300} />
            <Feld breit l="Beschreibung" v={d.beschreibung} s={(v) => aendere((x) => { x.beschreibung = v; })} zeilen={6} max={6000} />
            <Feld breit l="Ausstattung" v={d.ausstattung} s={(v) => aendere((x) => { x.ausstattung = v; })} zeilen={5} max={3000} hilfe="Ein Punkt pro Zeile, zum Beispiel: Fußbodenheizung" />
            <Feld l="Straße und Hausnummer" v={d.adresse.strasse} s={(v) => aendere((x) => { x.adresse.strasse = v; })} max={120} hilfe="Wird nur gezeigt, wenn Sie das möchten (Hinweise unten)." />
            <Feld l="Stadtteil" v={d.adresse.stadtteil} s={(v) => aendere((x) => { x.adresse.stadtteil = v; })} max={80} />
            <Feld l="Postleitzahl" v={d.adresse.plz} s={(v) => aendere((x) => { x.adresse.plz = v; })} max={10} />
            <Feld l="Ort" v={d.adresse.ort} s={(v) => aendere((x) => { x.adresse.ort = v; })} max={80} />
            <Feld breit l="Lage in ein paar Sätzen" v={d.lage.text} s={(v) => aendere((x) => { x.lage.text = v; })} zeilen={3} max={2000} />
          </div>
          <div className="p-unterliste">
            <h3>Wege</h3>
            {d.lage.wege.map((w, i) => (
              <div className="p-raster p-weg" key={i}>
                <Feld l="Ziel" v={w.ziel} s={(v) => aendere((x) => { x.lage.wege[i].ziel = v; })} max={120} platzhalter="S-Bahn Holstenstraße" />
                <Feld l="Minuten" v={w.minuten} s={(v) => aendere((x) => { x.lage.wege[i].minuten = v; })} zahl max={6} />
                <label className="p-feld">
                  <span>Wie</span>
                  <select value={w.art} onChange={(e) => aendere((x) => { x.lage.wege[i].art = e.target.value as WegEingabe["art"]; })}>
                    <option value="fuss">zu Fuß</option>
                    <option value="rad">mit dem Rad</option>
                    <option value="oepnv">mit Bus und Bahn</option>
                    <option value="auto">mit dem Auto</option>
                  </select>
                </label>
                <div className="p-feld p-unten"><button type="button" className="p-textknopf leise" onClick={() => aendere((x) => { x.lage.wege.splice(i, 1); })}>Entfernen</button></div>
              </div>
            ))}
            <button type="button" className="p-textknopf" onClick={() => aendere((x) => { x.lage.wege.push({ ziel: "", minuten: "", art: "fuss" }); })}>Weg hinzufügen</button>
          </div>
        </Abschnitt>

        <Abschnitt id="angebot" titel="Preis und Daten">
          <div className="p-feld">
            <span>Angebot</span>
            <div className="p-wahl">
              <label><input type="radio" checked={istKauf} onChange={() => aendere((x) => { x.angebot.art = "kauf"; })} /> Kauf</label>
              <label><input type="radio" checked={!istKauf} onChange={() => aendere((x) => { x.angebot.art = "miete"; })} /> Miete</label>
            </div>
          </div>
          <div className="p-raster">
            {istKauf ? (
              <>
                <Feld l="Kaufpreis in €" v={angebot.kaufpreis} s={(v) => aendere((x) => { x.angebot.kaufpreis = v; })} zahl max={20} />
                <Feld l="Hausgeld im Monat in €" v={angebot.hausgeld} s={(v) => aendere((x) => { x.angebot.hausgeld = v; })} zahl max={20} />
              </>
            ) : (
              <>
                <Feld l="Kaltmiete in €" v={angebot.kaltmiete} s={(v) => aendere((x) => { x.angebot.kaltmiete = v; })} zahl max={20} />
                <Feld l="Nebenkosten in €" v={angebot.nebenkosten} s={(v) => aendere((x) => { x.angebot.nebenkosten = v; })} zahl max={20} />
                <Feld l="Heizkosten in €" v={angebot.heizkosten} s={(v) => aendere((x) => { x.angebot.heizkosten = v; })} zahl max={20} />
                <Feld l="Kaution in €" v={angebot.kaution} s={(v) => aendere((x) => { x.angebot.kaution = v; })} zahl max={20} />
              </>
            )}
            <Feld l="Provision" v={angebot.provision} s={(v) => aendere((x) => { x.angebot.provision = v; })} max={200} platzhalter="3,57 % inkl. MwSt." />
            <Feld l="Wohnfläche in m²" v={d.eckdaten.wohnflaeche} s={(v) => aendere((x) => { x.eckdaten.wohnflaeche = v; })} zahl max={20} />
            <Feld l="Zimmer" v={d.eckdaten.zimmer} s={(v) => aendere((x) => { x.eckdaten.zimmer = v; })} zahl max={10} />
            <Feld l="Grundstück in m²" v={d.eckdaten.grundstueck} s={(v) => aendere((x) => { x.eckdaten.grundstueck = v; })} zahl max={20} />
            <Feld l="Baujahr" v={d.eckdaten.baujahr} s={(v) => aendere((x) => { x.eckdaten.baujahr = v; })} zahl max={10} />
            <Feld l="Etage" v={d.eckdaten.etage} s={(v) => aendere((x) => { x.eckdaten.etage = v; })} max={80} platzhalter="2. Obergeschoss von 4" />
            <Feld l="Bezug" v={d.eckdaten.bezug} s={(v) => aendere((x) => { x.eckdaten.bezug = v; })} max={80} platzhalter="ab sofort" />
            <Feld l="Heizung" v={d.eckdaten.heizung} s={(v) => aendere((x) => { x.eckdaten.heizung = v; })} max={120} />
            <Feld l="Stellplatz" v={d.eckdaten.stellplatz} s={(v) => aendere((x) => { x.eckdaten.stellplatz = v; })} max={120} />
            <Feld l="Energieklasse" v={d.eckdaten.energieKlasse} s={(v) => aendere((x) => { x.eckdaten.energieKlasse = v; })} max={4} platzhalter="B" />
            <Feld l="Energiekennwert in kWh/(m²·a)" v={d.eckdaten.energieWert} s={(v) => aendere((x) => { x.eckdaten.energieWert = v; })} zahl max={20} />
            <Feld l="Art des Ausweises" v={d.eckdaten.energieArt} s={(v) => aendere((x) => { x.eckdaten.energieArt = v; })} max={80} platzhalter="Verbrauchsausweis" />
            <Feld l="onOffice-Objektnummer" v={d.onofficeNr} s={(v) => aendere((x) => { x.onofficeNr = v; })} max={40} hilfe="Nur wenn Sie mit onOffice arbeiten." />
          </div>
        </Abschnitt>

        <Abschnitt id="video" titel="Video" text="Am besten in 4K bei Tageslicht, quer, in einem Zug ohne Schnitt: einmal durch die ganze Wohnung gehen, wie bei einer Besichtigung. In jedem Raum zwei bis drei Sekunden stehen bleiben, dort hält der Rundgang später an. Große Dateien gehen in Stücken hoch; bricht die Verbindung ab, wählen Sie dieselbe Datei noch einmal und es geht an der Stelle weiter.">
          <ul className="p-dateien">{video.map((x) => dateiZeile(x))}</ul>
          {auswahl(video.length ? "Anderes Video wählen" : "Video wählen", "video", "video/*,.mov,.mp4,.m4v")}
        </Abschnitt>

        <Abschnitt id="raeume" titel="Stockwerke und Räume" text="Räume in der Reihenfolge, in der man sie im Video sieht. Länge und Breite in Metern; ist ein Raum nicht rechteckig, reichen die größten Maße, den Rest nehmen wir aus dem Grundriss.">
          <div className="p-unterliste">
            <h3>Stockwerke</h3>
            {d.geschosse.map((g, i) => (
              <div className="p-raster p-weg" key={g.id}>
                <Feld l={`Stockwerk ${i + 1}`} v={g.name} s={(v) => aendere((x) => { x.geschosse[i].name = v; })} max={60} platzhalter="Erdgeschoss" />
                <div className="p-feld p-unten">
                  {d.geschosse.length > 1 && !d.raeume.some((r) => r.geschoss === g.id) && (
                    <button type="button" className="p-textknopf leise" onClick={() => aendere((x) => { x.geschosse.splice(i, 1); })}>Entfernen</button>
                  )}
                </div>
              </div>
            ))}
            <button type="button" className="p-textknopf" onClick={() => aendere((x) => { x.geschosse.push({ id: `g-${kurzId()}`, name: "" }); })}>Stockwerk hinzufügen</button>
          </div>

          <ol className="p-raeume">
            {d.raeume.map((r, i) => {
              const fotos = dateien.filter((x) => x.art === "foto" && x.raum === r.id);
              const l = zahlAus(r.laenge), b = zahlAus(r.breite);
              return (
                <li key={r.id} className="p-raum">
                  <div className="p-raum-kopf">
                    <h3>{r.name || `Raum ${i + 1}`}</h3>
                    <span className="p-leise">
                      {[geschossName(r.geschoss), l && b ? `${(l * b).toLocaleString("de-DE", { maximumFractionDigits: 1 })} m²` : ""].filter(Boolean).join(" · ")}
                    </span>
                    {!gesperrt && (
                      <span className="p-datei-aktionen">
                        <button type="button" className="p-textknopf" disabled={i === 0} onClick={() => verschiebe(i, -1)} aria-label="Nach oben">Hoch</button>
                        <button type="button" className="p-textknopf" disabled={i === d.raeume.length - 1} onClick={() => verschiebe(i, 1)} aria-label="Nach unten">Runter</button>
                        <button type="button" className="p-textknopf leise" onClick={() => entferneRaum(i)}>Entfernen</button>
                      </span>
                    )}
                  </div>
                  <div className="p-raster">
                    <Feld l="Name" v={r.name} s={(v) => aendere((x) => { x.raeume[i].name = v; })} max={60} platzhalter="Wohnzimmer" />
                    <label className="p-feld">
                      <span>Stockwerk</span>
                      <select value={r.geschoss} onChange={(e) => aendere((x) => { x.raeume[i].geschoss = e.target.value; })}>
                        <option value="">wählen</option>
                        {d.geschosse.map((g, k) => <option key={g.id} value={g.id}>{g.name || `Stockwerk ${k + 1}`}</option>)}
                      </select>
                    </label>
                    <Feld l="Länge in m" v={r.laenge} s={(v) => aendere((x) => { x.raeume[i].laenge = v; })} zahl max={10} />
                    <Feld l="Breite in m" v={r.breite} s={(v) => aendere((x) => { x.raeume[i].breite = v; })} zahl max={10} />
                    <Feld l="Deckenhöhe in m" v={r.deckenhoehe} s={(v) => aendere((x) => { x.raeume[i].deckenhoehe = v; })} zahl max={10} />
                    <Feld l="Im Video ab (Minute:Sekunde)" v={r.videoAb} s={(v) => aendere((x) => { x.raeume[i].videoAb = v; })} max={10} platzhalter="0:42" hilfe="Freiwillig, hilft uns beim Setzen der Haltepunkte." />
                    <Feld l="Stehen geblieben bei" v={r.videoHalt} s={(v) => aendere((x) => { x.raeume[i].videoHalt = v; })} max={10} platzhalter="0:47" />
                    <Feld breit l="Ein Satz zum Raum" v={r.satz} s={(v) => aendere((x) => { x.raeume[i].satz = v; })} max={400} />
                    <Feld breit l="Text" v={r.text} s={(v) => aendere((x) => { x.raeume[i].text = v; })} zeilen={4} max={3000} />
                    <Feld breit l="Stichworte" v={r.merkmale} s={(v) => aendere((x) => { x.raeume[i].merkmale = v; })} zeilen={3} max={1500} hilfe="Eins pro Zeile, zum Beispiel: Echtholzparkett" />
                  </div>
                  <div className="p-unterliste">
                    <h4>Fotos</h4>
                    <ul className="p-dateien p-fotos">{fotos.map((x) => dateiZeile(x, true))}</ul>
                    {auswahl("Fotos hinzufügen", "foto", "image/*,.heic", true, r.id)}
                  </div>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            className="p-knopf zweit"
            onClick={() => aendere((x) => { x.raeume.push({ id: `r-${kurzId()}`, name: "", geschoss: x.geschosse[0]?.id ?? "", laenge: "", breite: "", deckenhoehe: "", satz: "", text: "", merkmale: "", videoAb: "", videoHalt: "" }); })}
          >
            Raum hinzufügen
          </button>

          <div className="p-unterliste">
            <h3>Nebenräume</h3>
            <p className="p-leise">Keller, Abstellraum, Balkon: erscheinen im Grundriss, aber ohne eigenen Halt im Rundgang.</p>
            {d.nebenraeume.map((n, i) => (
              <div className="p-raster p-weg" key={n.id}>
                <Feld l="Name" v={n.name} s={(v) => aendere((x) => { x.nebenraeume[i].name = v; })} max={60} />
                <label className="p-feld">
                  <span>Stockwerk</span>
                  <select value={n.geschoss} onChange={(e) => aendere((x) => { x.nebenraeume[i].geschoss = e.target.value; })}>
                    <option value="">wählen</option>
                    {d.geschosse.map((g, k) => <option key={g.id} value={g.id}>{g.name || `Stockwerk ${k + 1}`}</option>)}
                  </select>
                </label>
                <Feld l="Länge in m" v={n.laenge} s={(v) => aendere((x) => { x.nebenraeume[i].laenge = v; })} zahl max={10} />
                <Feld l="Breite in m" v={n.breite} s={(v) => aendere((x) => { x.nebenraeume[i].breite = v; })} zahl max={10} />
                <div className="p-feld p-unten"><button type="button" className="p-textknopf leise" onClick={() => aendere((x) => { x.nebenraeume.splice(i, 1); })}>Entfernen</button></div>
              </div>
            ))}
            <button type="button" className="p-textknopf" onClick={() => aendere((x) => { x.nebenraeume.push({ id: `n-${kurzId()}`, name: "", geschoss: x.geschosse[0]?.id ?? "", laenge: "", breite: "" }); })}>Nebenraum hinzufügen</button>
          </div>
        </Abschnitt>

        <Abschnitt id="makler" titel="Ansprechpartner" text="Logo und Website erscheinen am Ende des Rundgangs; der Knopf dort führt auf Ihre Seite, am besten direkt auf das Exposé.">
          <div className="p-raster">
            <Feld l="Name" v={d.makler.name} s={(v) => aendere((x) => { x.makler.name = v; })} max={100} />
            <Feld l="Firma" v={d.makler.firma} s={(v) => aendere((x) => { x.makler.firma = v; })} max={120} />
            <Feld l="Telefon" v={d.makler.telefon} s={(v) => aendere((x) => { x.makler.telefon = v; })} typ="tel" max={40} />
            <Feld l="E-Mail" v={d.makler.email} s={(v) => aendere((x) => { x.makler.email = v; })} typ="email" max={160} />
            <Feld breit l="Link am Ende des Rundgangs" v={d.makler.website} s={(v) => aendere((x) => { x.makler.website = v; })} typ="url" max={300} platzhalter="https://" />
            <label className="p-feld">
              <span>Farbe für Knöpfe</span>
              <span className="p-farbe">
                <input type="color" value={/^#[0-9a-f]{6}$/i.test(d.makler.akzent) ? d.makler.akzent : "#1f5f4f"} onChange={(e) => aendere((x) => { x.makler.akzent = e.target.value; })} />
                <input value={d.makler.akzent} maxLength={7} placeholder="#1f5f4f" onChange={(e) => aendere((x) => { x.makler.akzent = e.target.value; })} />
              </span>
            </label>
          </div>
          <div className="p-zwei">
            <div className="p-unterliste">
              <h3>Logo</h3>
              <ul className="p-dateien p-fotos">{logo.map((x) => dateiZeile(x, true))}</ul>
              {auswahl(logo.length ? "Anderes Logo" : "Logo wählen", "logo", "image/*,.svg")}
            </div>
            <div className="p-unterliste">
              <h3>Foto des Ansprechpartners</h3>
              <ul className="p-dateien p-fotos">{portrait.map((x) => dateiZeile(x, true))}</ul>
              {auswahl(portrait.length ? "Anderes Foto" : "Foto wählen", "portrait", "image/*")}
            </div>
          </div>
        </Abschnitt>

        <Abschnitt id="unterlagen" titel="Unterlagen" text="Grundriss als PDF oder Bild, gern auch Exposé oder Energieausweis. Damit ordnen wir die Räume im Grundriss richtig an.">
          <ul className="p-dateien">{unterlagen.map((x) => dateiZeile(x))}</ul>
          {auswahl("Unterlagen hinzufügen", "unterlage", "application/pdf,image/*", true)}
          <div className="p-raster">
            <Feld breit l="Hinweise an HomeView" v={d.hinweise} s={(v) => aendere((x) => { x.hinweise = v; })} zeilen={4} max={4000} hilfe="Was wir wissen sollten: Adresse nicht zeigen, Termin für den Start, Besonderheiten im Video." />
          </div>
        </Abschnitt>
      </fieldset>

      <section className="p-abschnitt" id="einreichen">
        <h2>Einreichen</h2>
        {gesperrt ? (
          <p className="p-leise">Dieses Projekt ist schon bei uns.</p>
        ) : (
          <>
            {fehlt.length > 0 ? (
              <>
                <p>Bevor Sie einreichen können, fehlt noch:</p>
                <ul className="p-fehlt">{fehlt.map((f) => <li key={f}>{f}</li>)}</ul>
              </>
            ) : (
              <p>{stand === "eingereicht" ? "Eingereicht. Änderungen speichern sich von selbst, bis wir anfangen." : "Alles da. Nach dem Einreichen sehen wir uns die Angaben an und bauen den Rundgang."}</p>
            )}
            {meldung && (
              <div className={meldung.ok ? "p-ok" : "p-fehler"} role="status">
                <p>{meldung.text}</p>
                {meldung.liste && <ul>{meldung.liste.map((f) => <li key={f}>{f}</li>)}</ul>}
              </div>
            )}
            <div className="p-zeile">
              <button type="button" className="p-knopf" disabled={fehlt.length > 0 || aktiv > 0} onClick={einreichen}>
                {stand === "eingereicht" ? "Erneut einreichen" : "Projekt einreichen"}
              </button>
              {stand === "entwurf" && <button type="button" className="p-textknopf leise" onClick={verwerfen}>Entwurf löschen</button>}
            </div>
          </>
        )}
      </section>
      </div>
      </div>
    </div>
  );
}
