"use client";
// Admin-Verwaltung: Anfragen (Kontaktliste), Projekte mit ZIP-Download und Stand, Makler-Konten.
import { useEffect, useState } from "react";
import type { Anfrage, KontoOhneHash, Stand } from "@/lib/portal/typen";
import { STAND_TEXT } from "@/lib/portal/typen";
import { sende, datum, datumZeit, groesse } from "./api";

export interface ProjektZeile {
  id: string;
  titel: string;
  ort: string;
  kontoId: string;
  konto: string;
  stand: Stand;
  erstellt: string;
  eingereicht?: string;
  objektId?: string;
  dateien: number;
  bytes: number;
  offen: number;
  video: boolean;
}

interface Props {
  anfragen: Anfrage[];
  projekte: ProjektZeile[];
  konten: KontoOhneHash[];
  rundgaenge: { id: string; titel: string }[];
}

const MERKER = "hv-admin-passwort";

/** Startpasswort einmal zeigen; danach ist es nirgends mehr zu sehen. */
function Passwort({ fuer, passwort, weg }: { fuer: string; passwort: string; weg: () => void }) {
  return (
    <div className="p-passwort" role="status">
      <p>Zugang für <strong>{fuer}</strong>. Das Passwort wird nur jetzt angezeigt, bitte gleich weitergeben:</p>
      <p className="p-passwort-wert"><code>{passwort}</code></p>
      <p className="p-leise">Anmelden unter {typeof window !== "undefined" ? window.location.origin : ""}/de/anmelden. Der Makler kann das Passwort in seinem Konto ändern.</p>
      <button type="button" className="p-textknopf" onClick={weg}>Ausblenden</button>
    </div>
  );
}

export default function Admin({ anfragen: a0, projekte: p0, konten: k0, rundgaenge }: Props) {
  const [anfragen, setAnfragen] = useState(a0);
  const [projekte, setProjekte] = useState(p0);
  const [konten, setKonten] = useState(k0);
  const [passwort, setPasswort] = useState<{ fuer: string; passwort: string } | null>(null);
  const [meldung, setMeldung] = useState("");
  const [online, setOnline] = useState<Record<string, string>>({});

  useEffect(() => {
    const x = sessionStorage.getItem(MERKER);
    if (!x) return;
    sessionStorage.removeItem(MERKER);
    const y = JSON.parse(x) as { fuer?: string; passwort?: string; hinweis?: string };
    if (y.passwort && y.fuer) setPasswort({ fuer: y.fuer, passwort: y.passwort });
    if (y.hinweis) setMeldung(y.hinweis);
  }, []);

  const versuche = async (fn: () => Promise<void>) => {
    setMeldung("");
    try { await fn(); } catch (e) { setMeldung((e as Error).message); }
  };
  const neuLaden = () => window.location.reload();

  const anfrageAktion = (x: Anfrage, aktion: "annehmen" | "ablehnen" | "neu" | "loeschen") => versuche(async () => {
    if (aktion === "loeschen" && !confirm(`Anfrage von ${x.name} löschen?`)) return;
    const r = await sende<{ passwort?: string | null; konto?: { email: string } }>(`/api/admin/anfragen/${x.id}`, "POST", { aktion });
    if (aktion === "loeschen") return setAnfragen((l) => l.filter((y) => y.id !== x.id));
    if (aktion === "annehmen") {
      // Konto und Projekt sind neu: Seite frisch laden. Das Passwort wartet so lange in diesem Tab.
      sessionStorage.setItem(MERKER, JSON.stringify(r.passwort ? { fuer: r.konto!.email, passwort: r.passwort } : { hinweis: `Angenommen. ${x.email} hat schon ein Konto, das Projekt liegt jetzt darin.` }));
      return neuLaden();
    }
    setAnfragen((l) => l.map((y) => (y.id === x.id ? { ...y, stand: aktion === "ablehnen" ? "abgelehnt" : "neu" } : y)));
  });

  const setzeStand = (p: ProjektZeile, stand: Stand) => versuche(async () => {
    const objektId = stand === "online" ? (online[p.id] ?? p.objektId ?? "").trim() : undefined;
    if (stand === "online" && !objektId) throw new Error("Für „Online“ zuerst die ID des Rundgangs wählen");
    await sende(`/api/admin/einreichungen/${p.id}`, "POST", { stand, objektId });
    setProjekte((l) => l.map((y) => (y.id === p.id ? { ...y, stand, objektId: objektId ?? y.objektId } : y)));
    if (objektId) setKonten((l) => l.map((k) => (k.id === p.kontoId && !k.objekte.includes(objektId) ? { ...k, objekte: [...k.objekte, objektId] } : k)));
  });

  const loescheProjekt = (p: ProjektZeile) => versuche(async () => {
    if (!confirm(`Projekt „${p.titel || "ohne Titel"}“ mit allen Dateien löschen?`)) return;
    await sende(`/api/admin/einreichungen/${p.id}`, "POST", { aktion: "loeschen" });
    setProjekte((l) => l.filter((y) => y.id !== p.id));
  });

  const kontoAktion = (k: KontoOhneHash, aktion: "passwort" | "loeschen") => versuche(async () => {
    if (aktion === "loeschen" && !confirm(`Konto ${k.email} löschen? Projekte bleiben hier sichtbar.`)) return;
    if (aktion === "passwort" && !confirm(`Neues Passwort für ${k.email}? Das alte gilt dann nicht mehr.`)) return;
    const r = await sende<{ passwort?: string }>(`/api/admin/konten/${k.id}`, "POST", { aktion });
    if (aktion === "loeschen") setKonten((l) => l.filter((y) => y.id !== k.id));
    if (r.passwort) setPasswort({ fuer: k.email, passwort: r.passwort });
  });

  const schalteRundgang = (k: KontoOhneHash, id: string, an: boolean) => versuche(async () => {
    const objekte = an ? [...k.objekte, id] : k.objekte.filter((o) => o !== id);
    await sende(`/api/admin/konten/${k.id}`, "POST", { aktion: "objekte", objekte });
    setKonten((l) => l.map((y) => (y.id === k.id ? { ...y, objekte } : y)));
  });

  const neueAnfragen = anfragen.filter((x) => x.stand === "neu").length;
  const titel = (id: string) => rundgaenge.find((r) => r.id === id)?.titel ?? id;

  return (
    <div className="p-admin">
      <nav className="p-sprung" aria-label="Abschnitte">
        <a href="#anfragen">Anfragen{neueAnfragen ? ` (${neueAnfragen} neu)` : ""}</a>
        <a href="#projekte">Projekte</a>
        <a href="#konten">Konten</a>
        <a href="/api/admin/kontakte">Kontaktliste als CSV</a>
      </nav>

      {passwort && <Passwort {...passwort} weg={() => setPasswort(null)} />}
      {meldung && <p className="p-fehler" role="alert">{meldung}</p>}

      <section id="anfragen" className="p-abschnitt">
        <h2>Anfragen</h2>
        {anfragen.length === 0 ? <p className="p-leise">Noch keine Anfragen. Das Formular liegt unter /de/anfrage.</p> : (
          <ul className="p-liste">
            {anfragen.map((x) => (
              <li key={x.id} data-stand={x.stand}>
                <div className="p-liste-kopf">
                  <strong>{x.firma || x.name}</strong>
                  <span className="p-stand">{x.stand === "neu" ? "Neu" : x.stand === "angenommen" ? "Angenommen" : "Abgelehnt"}</span>
                  <span className="p-leise">{datumZeit(x.erstellt)}</span>
                </div>
                <p>
                  {x.firma && <>{x.name} · </>}
                  <a href={`mailto:${x.email}`}>{x.email}</a>
                  {x.telefon && <> · <a href={`tel:${x.telefon.replace(/[^+\d]/g, "")}`}>{x.telefon}</a></>}
                  {x.website && <> · <a href={/^https?:\/\//.test(x.website) ? x.website : `https://${x.website}`} target="_blank" rel="noreferrer noopener">{x.website.replace(/^https?:\/\//, "")}</a></>}
                </p>
                <p className="p-leise">
                  {[x.objekt.art === "kauf" ? "Kauf" : x.objekt.art === "miete" ? "Miete" : "", x.objekt.ort, x.objekt.wohnflaeche && `${x.objekt.wohnflaeche} m²`, x.objekt.zimmer && `${x.objekt.zimmer} Zimmer`].filter(Boolean).join(" · ")}
                </p>
                {x.nachricht && <p className="p-nachricht">{x.nachricht}</p>}
                <div className="p-aktionen">
                  {x.stand !== "angenommen" && <button type="button" className="p-knopf klein" onClick={() => anfrageAktion(x, "annehmen")}>Annehmen und Konto anlegen</button>}
                  {x.stand === "neu" && <button type="button" className="p-textknopf" onClick={() => anfrageAktion(x, "ablehnen")}>Ablehnen</button>}
                  {x.stand === "abgelehnt" && <button type="button" className="p-textknopf" onClick={() => anfrageAktion(x, "neu")}>Wieder öffnen</button>}
                  <button type="button" className="p-textknopf leise" onClick={() => anfrageAktion(x, "loeschen")}>Löschen</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="projekte" className="p-abschnitt">
        <h2>Projekte</h2>
        {projekte.length === 0 ? <p className="p-leise">Noch keine Projekte. Sie entstehen beim Annehmen einer Anfrage oder wenn ein Makler im Konto eins anlegt.</p> : (
          <ul className="p-liste">
            {projekte.map((p) => (
              <li key={p.id}>
                <div className="p-liste-kopf">
                  <strong>{p.titel || "Ohne Titel"}</strong>
                  <span className="p-stand" data-stand={p.stand}>{STAND_TEXT[p.stand]}</span>
                  <span className="p-leise">{p.eingereicht ? `eingereicht ${datum(p.eingereicht)}` : `angelegt ${datum(p.erstellt)}`}</span>
                </div>
                <p className="p-leise">
                  {[p.konto, p.ort, `${p.dateien} Dateien, ${groesse(p.bytes)}`, p.video ? "mit Video" : "ohne Video", p.offen ? `${p.offen} Upload(s) unvollständig` : ""].filter(Boolean).join(" · ")}
                </p>
                <div className="p-aktionen">
                  <a className="p-knopf klein" href={`/api/admin/einreichungen/${p.id}/zip`} download>ZIP herunterladen</a>
                  <label className="p-klein-feld">
                    <span>Stand</span>
                    <select value={p.stand} onChange={(e) => setzeStand(p, e.target.value as Stand)}>
                      {(Object.keys(STAND_TEXT) as Stand[]).map((s) => <option key={s} value={s}>{STAND_TEXT[s]}</option>)}
                    </select>
                  </label>
                  <label className="p-klein-feld">
                    <span>Rundgang</span>
                    <select value={online[p.id] ?? p.objektId ?? ""} onChange={(e) => setOnline((o) => ({ ...o, [p.id]: e.target.value }))}>
                      <option value="">wählen</option>
                      {rundgaenge.map((r) => <option key={r.id} value={r.id}>{r.id}</option>)}
                    </select>
                  </label>
                  <button type="button" className="p-textknopf" onClick={() => setzeStand(p, "online")}>Online setzen</button>
                  {p.objektId && <a href={`/de/${p.objektId}`} target="_blank" rel="noreferrer">Rundgang ansehen</a>}
                  <button type="button" className="p-textknopf leise" onClick={() => loescheProjekt(p)}>Löschen</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="konten" className="p-abschnitt">
        <h2>Konten</h2>
        <form
          className="p-raster p-neu"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            versuche(async () => {
              const r = await sende<{ konto: KontoOhneHash; passwort: string }>("/api/admin/konten", "POST", { name: f.get("name"), firma: f.get("firma"), email: f.get("email") });
              setKonten((l) => [r.konto, ...l]);
              setPasswort({ fuer: r.konto.email, passwort: r.passwort });
              form.reset();
            });
          }}
        >
          <label className="p-feld"><span>Name</span><input name="name" required /></label>
          <label className="p-feld"><span>Firma</span><input name="firma" /></label>
          <label className="p-feld"><span>E-Mail</span><input name="email" type="email" required /></label>
          <div className="p-feld p-unten"><button className="p-knopf klein">Konto anlegen</button></div>
        </form>
        {konten.length === 0 ? <p className="p-leise">Noch keine Konten.</p> : (
          <ul className="p-liste">
            {konten.map((k) => (
              <li key={k.id}>
                <div className="p-liste-kopf">
                  <strong>{k.name}</strong>
                  <span className="p-leise">{k.firma}</span>
                  <span className="p-leise">{k.letzteAnmeldung ? `zuletzt da ${datumZeit(k.letzteAnmeldung)}` : "noch nie angemeldet"}</span>
                </div>
                <p><a href={`mailto:${k.email}`}>{k.email}</a></p>
                <div className="p-rundgaenge">
                  <span className="p-leise">Rundgänge im Konto:</span>
                  {rundgaenge.map((r) => (
                    <label key={r.id}>
                      <input type="checkbox" checked={k.objekte.includes(r.id)} onChange={(e) => schalteRundgang(k, r.id, e.target.checked)} /> {titel(r.id)}
                    </label>
                  ))}
                </div>
                <div className="p-aktionen">
                  <button type="button" className="p-textknopf" onClick={() => kontoAktion(k, "passwort")}>Neues Passwort</button>
                  <button type="button" className="p-textknopf leise" onClick={() => kontoAktion(k, "loeschen")}>Löschen</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
