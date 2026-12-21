"use client";
// Verwaltung: Anfragen, Projekte und Konten als Tabellen. Ein Klick auf eine Zeile öffnet
// rechts ein Blatt mit allen Angaben und den Aktionen.
import { useEffect, useState } from "react";
import type { Anfrage, KontoOhneHash, Stand } from "@/lib/portal/typen";
import { STAND_TEXT } from "@/lib/portal/typen";
import type { ProjektZeile } from "@/lib/portal/ansicht";
import { sende, datum, datumZeit, groesse } from "./api";
import Seitenblatt from "./Seitenblatt";
import { Reiter, Suche, passt, useAdresse, useAktion } from "./Tabelle";

type Rundgang = { id: string; titel: string };

// ---------- Einmal-Passwort und Hinweise ----------

const MERKER = "hv-admin-passwort";

/** Passwort einmal zeigen, auch über einen Seitenwechsel hinweg (nur in diesem Tab). */
export function zeigeEinmal(x: { fuer?: string; passwort?: string; hinweis?: string }, nachNeuladen = false) {
  sessionStorage.setItem(MERKER, JSON.stringify(x));
  if (!nachNeuladen) window.dispatchEvent(new Event(MERKER));
}

export function Hinweise() {
  const [x, setX] = useState<{ fuer?: string; passwort?: string; hinweis?: string } | null>(null);
  useEffect(() => {
    const lies = () => {
      const roh = sessionStorage.getItem(MERKER);
      if (!roh) return;
      sessionStorage.removeItem(MERKER);
      setX(JSON.parse(roh));
    };
    lies();
    window.addEventListener(MERKER, lies);
    return () => window.removeEventListener(MERKER, lies);
  }, []);
  if (!x) return null;
  if (!x.passwort) return <p className="p-ok" role="status">{x.hinweis} <button type="button" className="p-textknopf" onClick={() => setX(null)}>Ausblenden</button></p>;
  return (
    <div className="p-passwort" role="status">
      <p>Zugang für <strong>{x.fuer}</strong>. Das Passwort wird nur jetzt angezeigt, bitte gleich weitergeben:</p>
      <p className="p-passwort-wert"><code>{x.passwort}</code></p>
      <p className="p-leise">Anmelden unter {window.location.origin}/de/anmelden. Der Makler kann das Passwort in seinem Konto ändern.</p>
      <button type="button" className="p-textknopf" onClick={() => setX(null)}>Ausblenden</button>
    </div>
  );
}

// ---------- kleine Teile ----------

const ANFRAGE_TEXT: Record<Anfrage["stand"], string> = { neu: "Neu", angenommen: "Angenommen", abgelehnt: "Abgelehnt" };
const ANFRAGE_PUNKT: Record<Anfrage["stand"], string> = { neu: "offen", angenommen: "online", abgelehnt: "aus" };

function Punkt({ stand, text }: { stand: string; text: string }) {
  return <span className="p-stand" data-stand={stand}>{text}</span>;
}

function Daten({ zeilen }: { zeilen: [string, React.ReactNode][] }) {
  return (
    <dl className="p-daten">
      {zeilen.filter(([, v]) => v !== "" && v !== undefined && v !== null && v !== false).map(([k, v]) => (
        <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
      ))}
    </dl>
  );
}

const webLink = (w: string) => (/^https?:\/\//.test(w) ? w : `https://${w}`);
const objektText = (o: Anfrage["objekt"]) =>
  [o.art === "kauf" ? "Kauf" : o.art === "miete" ? "Miete" : "", o.ort, o.wohnflaeche && `${o.wohnflaeche} m²`, o.zimmer && `${o.zimmer} Zi.`].filter(Boolean).join(" · ");

function Zeile({ offen, oeffne, children }: { offen: boolean; oeffne: () => void; children: React.ReactNode }) {
  return <tr className="p-klickbar" aria-selected={offen} onClick={oeffne}>{children}</tr>;
}

/** Erste Spalte: Knopf, damit die Zeile auch mit der Tastatur aufgeht. */
function Erste({ oeffne, titel, unter }: { oeffne: () => void; titel: string; unter?: string }) {
  return (
    <td>
      <button type="button" className="p-zeilenknopf" onClick={(e) => { e.stopPropagation(); oeffne(); }}>{titel}</button>
      {unter && <span className="p-zelle-unter">{unter}</span>}
    </td>
  );
}

// ---------- Anfragen ----------

export function Anfragen({ anfragen: a0 }: { anfragen: Anfrage[] }) {
  const [anfragen, setAnfragen] = useState(a0);
  const [filter, setFilter] = useState<"neu" | "angenommen" | "abgelehnt" | "alle">(a0.some((x) => x.stand === "neu") ? "neu" : "alle");
  const [suche, setSuche] = useState("");
  const [id, setId] = useAdresse("id");
  const { fehler, setFehler, laeuft, fuehreAus } = useAktion();
  const x = anfragen.find((y) => y.id === id) ?? null;

  useEffect(() => { if (id && x && filter !== "alle" && x.stand !== filter) setFilter("alle"); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const zahl = (s: Anfrage["stand"]) => anfragen.filter((y) => y.stand === s).length;
  const liste = anfragen.filter((y) => (filter === "alle" || y.stand === filter) && passt(suche, y.name, y.firma, y.email, y.objekt.ort, y.telefon));

  const aktion = (a: Anfrage, was: "annehmen" | "ablehnen" | "neu" | "loeschen") => fuehreAus(async () => {
    if (was === "loeschen" && !confirm(`Anfrage von ${a.name} löschen?`)) return;
    const r = await sende<{ passwort?: string | null; konto?: { id: string; email: string } }>(`/api/admin/anfragen/${a.id}`, "POST", { aktion: was });
    if (was === "loeschen") { setId(null); return setAnfragen((l) => l.filter((y) => y.id !== a.id)); }
    if (was === "annehmen") {
      zeigeEinmal(r.passwort ? { fuer: r.konto!.email, passwort: r.passwort } : { hinweis: `Angenommen. ${a.email} hat schon ein Konto, das Projekt liegt jetzt darin.` }, true);
      // Projekt-ID kennt nur der Server: Seite neu laden, das Passwort wartet in diesem Tab
      window.location.reload();
      return;
    }
    setAnfragen((l) => l.map((y) => (y.id === a.id ? { ...y, stand: was === "ablehnen" ? "abgelehnt" : "neu" } : y)));
  });

  return (
    <>
      <Hinweise />
      <div className="p-werkzeug">
        <Reiter
          wert={filter}
          setze={setFilter}
          punkte={[
            { wert: "neu", text: "Neu", zahl: zahl("neu") },
            { wert: "angenommen", text: "Angenommen", zahl: zahl("angenommen") },
            { wert: "abgelehnt", text: "Abgelehnt", zahl: zahl("abgelehnt") },
            { wert: "alle", text: "Alle", zahl: anfragen.length },
          ]}
        />
        <Suche wert={suche} setze={setSuche} platzhalter="Name, Firma, E-Mail, Ort" />
      </div>
      {liste.length === 0 ? (
        <p className="p-leer">{anfragen.length === 0 ? "Noch keine Anfragen. Das Formular liegt unter /de/anfrage." : "Keine Anfragen in dieser Auswahl."}</p>
      ) : (
        <div className="p-tabelle-rahmen">
          <table className="p-tabelle">
            <thead>
              <tr><th>Name</th><th>Firma</th><th>Kontakt</th><th>Objekt</th><th>Eingang</th><th>Stand</th></tr>
            </thead>
            <tbody>
              {liste.map((y) => (
                <Zeile key={y.id} offen={y.id === id} oeffne={() => { setFehler(""); setId(y.id); }}>
                  <Erste oeffne={() => { setFehler(""); setId(y.id); }} titel={y.name} />
                  <td>{y.firma}</td>
                  <td>{y.email}{y.telefon && <span className="p-zelle-unter">{y.telefon}</span>}</td>
                  <td>{objektText(y.objekt)}</td>
                  <td className="p-nowrap">{datumZeit(y.erstellt)}</td>
                  <td><Punkt stand={ANFRAGE_PUNKT[y.stand]} text={ANFRAGE_TEXT[y.stand]} /></td>
                </Zeile>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Seitenblatt
        offen={!!x}
        onZu={() => setId(null)}
        titel={x ? x.firma || x.name : ""}
        unter={x && <>Eingang {datumZeit(x.erstellt)} · <Punkt stand={ANFRAGE_PUNKT[x.stand]} text={ANFRAGE_TEXT[x.stand]} /></>}
        fuss={x && (
          <>
            {x.stand !== "angenommen" && <button type="button" className="p-knopf klein" disabled={laeuft} onClick={() => aktion(x, "annehmen")}>Annehmen und Konto anlegen</button>}
            {x.stand === "neu" && <button type="button" className="p-knopf zweit klein" disabled={laeuft} onClick={() => aktion(x, "ablehnen")}>Ablehnen</button>}
            {x.stand === "abgelehnt" && <button type="button" className="p-knopf zweit klein" disabled={laeuft} onClick={() => aktion(x, "neu")}>Wieder öffnen</button>}
            <button type="button" className="p-textknopf leise p-rechts" disabled={laeuft} onClick={() => aktion(x, "loeschen")}>Löschen</button>
          </>
        )}
      >
        {x && (
          <>
            {fehler && <p className="p-fehler" role="alert">{fehler}</p>}
            <h3>Kontakt</h3>
            <Daten zeilen={[
              ["Name", x.name],
              ["Firma", x.firma],
              ["E-Mail", <a key="m" href={`mailto:${x.email}`}>{x.email}</a>],
              ["Telefon", x.telefon && <a href={`tel:${x.telefon.replace(/[^+\d]/g, "")}`}>{x.telefon}</a>],
              ["Website", x.website && <a href={webLink(x.website)} target="_blank" rel="noreferrer noopener">{x.website.replace(/^https?:\/\//, "")}</a>],
            ]} />
            <h3>Objekt</h3>
            <Daten zeilen={[
              ["Art", x.objekt.art === "kauf" ? "Kauf" : x.objekt.art === "miete" ? "Miete" : "Keine Angabe"],
              ["Ort", x.objekt.ort],
              ["Wohnfläche", x.objekt.wohnflaeche && `${x.objekt.wohnflaeche} m²`],
              ["Zimmer", x.objekt.zimmer],
            ]} />
            {x.nachricht && (<><h3>Nachricht</h3><p className="p-nachricht">{x.nachricht}</p></>)}
            {x.stand === "angenommen" && (
              <>
                <h3>Angelegt</h3>
                <p className="p-verweise">
                  {x.kontoId && <a href={`/de/admin/konten?id=${x.kontoId}`}>Konto öffnen</a>}
                  {x.einreichungId && <a href={`/de/admin/projekte?id=${x.einreichungId}`}>Projekt öffnen</a>}
                </p>
              </>
            )}
          </>
        )}
      </Seitenblatt>
    </>
  );
}

// ---------- Projekte ----------

export function Projekte({ projekte: p0, rundgaenge }: { projekte: ProjektZeile[]; rundgaenge: Rundgang[] }) {
  const [projekte, setProjekte] = useState(p0);
  const [filter, setFilter] = useState<Stand | "alle">(p0.some((p) => p.stand === "eingereicht") ? "eingereicht" : "alle");
  const [suche, setSuche] = useState("");
  const [id, setId] = useAdresse("id");
  const [wahl, setWahl] = useState<Record<string, string>>({});
  const { fehler, setFehler, laeuft, fuehreAus } = useAktion();
  const p = projekte.find((y) => y.id === id) ?? null;

  useEffect(() => { if (id && p && filter !== "alle" && p.stand !== filter) setFilter("alle"); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const zahl = (s: Stand) => projekte.filter((y) => y.stand === s).length;
  const liste = projekte.filter((y) => (filter === "alle" || y.stand === filter) && passt(suche, y.titel, y.ort, y.konto, y.objektId));
  const oeffne = (y: ProjektZeile) => { setFehler(""); setId(y.id); };

  const setzeStand = (y: ProjektZeile, stand: Stand) => fuehreAus(async () => {
    const objektId = stand === "online" ? (wahl[y.id] ?? y.objektId ?? "").trim() : undefined;
    if (stand === "online" && !objektId) throw new Error("Für „Online“ zuerst den Rundgang wählen");
    await sende(`/api/admin/einreichungen/${y.id}`, "POST", { stand, objektId });
    setProjekte((l) => l.map((z) => (z.id === y.id ? { ...z, stand, objektId: objektId ?? z.objektId } : z)));
  });

  const loesche = (y: ProjektZeile) => fuehreAus(async () => {
    if (!confirm(`Projekt „${y.titel || "ohne Titel"}“ mit allen Dateien löschen?`)) return;
    await sende(`/api/admin/einreichungen/${y.id}`, "POST", { aktion: "loeschen" });
    setId(null);
    setProjekte((l) => l.filter((z) => z.id !== y.id));
  });

  const zeitpunkt = (y: ProjektZeile) => (y.eingereicht ? `eingereicht ${datum(y.eingereicht)}` : `angelegt ${datum(y.erstellt)}`);
  const inhalt = (y: ProjektZeile) =>
    [`${y.raeume} ${y.raeume === 1 ? "Raum" : "Räume"}`, `${y.fotos} ${y.fotos === 1 ? "Foto" : "Fotos"}`, y.video ? "Video" : "kein Video"].join(" · ");

  return (
    <>
      <Hinweise />
      <div className="p-werkzeug">
        <Reiter
          wert={filter}
          setze={setFilter}
          punkte={[
            { wert: "eingereicht", text: "Eingereicht", zahl: zahl("eingereicht") },
            { wert: "in_arbeit", text: "In Arbeit", zahl: zahl("in_arbeit") },
            { wert: "entwurf", text: "Entwurf", zahl: zahl("entwurf") },
            { wert: "online", text: "Online", zahl: zahl("online") },
            { wert: "alle", text: "Alle", zahl: projekte.length },
          ]}
        />
        <Suche wert={suche} setze={setSuche} platzhalter="Titel, Ort, Makler" />
      </div>
      {liste.length === 0 ? (
        <p className="p-leer">{projekte.length === 0 ? "Noch keine Projekte. Sie entstehen beim Annehmen einer Anfrage oder wenn ein Makler im Konto eins anlegt." : "Keine Projekte in dieser Auswahl."}</p>
      ) : (
        <div className="p-tabelle-rahmen">
          <table className="p-tabelle">
            <thead>
              <tr><th>Projekt</th><th>Makler</th><th>Inhalt</th><th className="p-zahl">Dateien</th><th>Datum</th><th>Stand</th></tr>
            </thead>
            <tbody>
              {liste.map((y) => (
                <Zeile key={y.id} offen={y.id === id} oeffne={() => oeffne(y)}>
                  <Erste oeffne={() => oeffne(y)} titel={y.titel || "Ohne Titel"} unter={y.ort} />
                  <td>{y.konto}</td>
                  <td>{inhalt(y)}{y.offen > 0 && <span className="p-zelle-unter">{y.offen} Upload{y.offen > 1 ? "s" : ""} unvollständig</span>}</td>
                  <td className="p-zahl">{groesse(y.bytes)}</td>
                  <td className="p-nowrap">{zeitpunkt(y)}</td>
                  <td><Punkt stand={y.stand} text={STAND_TEXT[y.stand]} /></td>
                </Zeile>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Seitenblatt
        offen={!!p}
        onZu={() => setId(null)}
        titel={p ? p.titel || "Ohne Titel" : ""}
        unter={p && <>{p.konto} · {zeitpunkt(p)}</>}
        fuss={p && (
          <>
            <a className="p-knopf klein" href={`/api/admin/einreichungen/${p.id}/zip`} download>ZIP herunterladen</a>
            {p.objektId && <a className="p-knopf zweit klein" href={`/de/${p.objektId}`} target="_blank" rel="noreferrer">Rundgang ansehen</a>}
            <button type="button" className="p-textknopf leise p-rechts" disabled={laeuft} onClick={() => loesche(p)}>Löschen</button>
          </>
        )}
      >
        {p && (
          <>
            {fehler && <p className="p-fehler" role="alert">{fehler}</p>}
            <h3>Stand</h3>
            <div className="p-staende" role="radiogroup" aria-label="Stand">
              {(Object.keys(STAND_TEXT) as Stand[]).map((s) => (
                <label key={s} className="p-ankreuz">
                  <input type="radio" name={`stand-${p.id}`} checked={p.stand === s} disabled={laeuft} onChange={() => setzeStand(p, s)} />
                  {STAND_TEXT[s]}
                </label>
              ))}
            </div>
            <div className="p-raster p-online">
              <label className="p-feld">
                <span>Rundgang für „Online“</span>
                <select value={wahl[p.id] ?? p.objektId ?? ""} onChange={(e) => setWahl((o) => ({ ...o, [p.id]: e.target.value }))}>
                  <option value="">wählen</option>
                  {rundgaenge.map((r) => <option key={r.id} value={r.id}>{r.id} · {r.titel}</option>)}
                </select>
                <small>Erst den Ordner unter public/objekte anlegen und veröffentlichen, dann hier wählen. Der Rundgang kommt damit auch ins Konto des Maklers.</small>
              </label>
              <div className="p-feld p-unten">
                <button type="button" className="p-knopf zweit klein" disabled={laeuft} onClick={() => setzeStand(p, "online")}>Online setzen</button>
              </div>
            </div>
            <h3>Inhalt</h3>
            <Daten zeilen={[
              ["Ort", p.ort],
              ["Räume", String(p.raeume)],
              ["Fotos", String(p.fotos)],
              ["Video", p.video ? "vollständig" : "fehlt"],
              ["Dateien", `${p.dateien}, zusammen ${groesse(p.bytes)}`],
              ["Unvollständig", p.offen > 0 && `${p.offen} Upload${p.offen > 1 ? "s" : ""}`],
              ["Angelegt", datumZeit(p.erstellt)],
              ["Zuletzt geändert", p.geaendert && datumZeit(p.geaendert)],
              ["Eingereicht", p.eingereicht && datumZeit(p.eingereicht)],
              ["Rundgang", p.objektId && <a href={`/de/${p.objektId}`} target="_blank" rel="noreferrer">/de/{p.objektId}</a>],
            ]} />
            <p className="p-verweise"><a href={`/de/admin/konten?id=${p.kontoId}`}>Konto des Maklers öffnen</a></p>
          </>
        )}
      </Seitenblatt>
    </>
  );
}

// ---------- Konten ----------

export function Konten({ konten: k0, rundgaenge, projekte, neu: neu0 }: {
  konten: KontoOhneHash[];
  rundgaenge: Rundgang[];
  projekte: Pick<ProjektZeile, "id" | "titel" | "kontoId" | "stand">[];
  neu?: boolean;
}) {
  const [konten, setKonten] = useState(k0);
  const [suche, setSuche] = useState("");
  const [id, setId] = useAdresse("id");
  const [neu, setNeu] = useAdresse("neu", neu0 ? "1" : null);
  const { fehler, setFehler, laeuft, fuehreAus } = useAktion();
  const k = konten.find((y) => y.id === id) ?? null;
  const liste = konten.filter((y) => passt(suche, y.name, y.firma, y.email));
  const titel = (rid: string) => rundgaenge.find((r) => r.id === rid)?.titel ?? rid;
  const oeffne = (y: KontoOhneHash) => { setFehler(""); setId(y.id); };

  const aktion = (y: KontoOhneHash, was: "passwort" | "loeschen") => fuehreAus(async () => {
    if (was === "loeschen" && !confirm(`Konto ${y.email} löschen? Projekte bleiben in der Verwaltung.`)) return;
    if (was === "passwort" && !confirm(`Neues Passwort für ${y.email}? Das alte gilt dann nicht mehr.`)) return;
    const r = await sende<{ passwort?: string }>(`/api/admin/konten/${y.id}`, "POST", { aktion: was });
    if (was === "loeschen") { setId(null); setKonten((l) => l.filter((z) => z.id !== y.id)); }
    if (r.passwort) { setId(null); zeigeEinmal({ fuer: y.email, passwort: r.passwort }); }
  });

  const schalte = (y: KontoOhneHash, rid: string, an: boolean) => fuehreAus(async () => {
    const objekte = an ? [...y.objekte, rid] : y.objekte.filter((o) => o !== rid);
    await sende(`/api/admin/konten/${y.id}`, "POST", { aktion: "objekte", objekte });
    setKonten((l) => l.map((z) => (z.id === y.id ? { ...z, objekte } : z)));
  });

  return (
    <>
      <Hinweise />
      <div className="p-werkzeug">
        <p className="p-leise">{konten.length} {konten.length === 1 ? "Konto" : "Konten"}</p>
        <Suche wert={suche} setze={setSuche} platzhalter="Name, Firma, E-Mail" />
      </div>
      {liste.length === 0 ? (
        <p className="p-leer">{konten.length === 0 ? "Noch keine Konten. Sie entstehen beim Annehmen einer Anfrage oder über „Konto anlegen“." : "Kein Konto passt zur Suche."}</p>
      ) : (
        <div className="p-tabelle-rahmen">
          <table className="p-tabelle">
            <thead>
              <tr><th>Name</th><th>Firma</th><th>E-Mail</th><th className="p-zahl">Rundgänge</th><th className="p-zahl">Projekte</th><th>Zuletzt angemeldet</th></tr>
            </thead>
            <tbody>
              {liste.map((y) => (
                <Zeile key={y.id} offen={y.id === id} oeffne={() => oeffne(y)}>
                  <Erste oeffne={() => oeffne(y)} titel={y.name} />
                  <td>{y.firma}</td>
                  <td>{y.email}</td>
                  <td className="p-zahl">{y.objekte.length}</td>
                  <td className="p-zahl">{projekte.filter((p) => p.kontoId === y.id).length}</td>
                  <td className="p-nowrap">{y.letzteAnmeldung ? datumZeit(y.letzteAnmeldung) : <span className="p-leise">noch nie</span>}</td>
                </Zeile>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Seitenblatt
        offen={!!k}
        onZu={() => setId(null)}
        titel={k?.name ?? ""}
        unter={k && [k.firma, `angelegt ${datum(k.erstellt)}`].filter(Boolean).join(" · ")}
        fuss={k && (
          <>
            <button type="button" className="p-knopf zweit klein" disabled={laeuft} onClick={() => aktion(k, "passwort")}>Neues Passwort erzeugen</button>
            <button type="button" className="p-textknopf leise p-rechts" disabled={laeuft} onClick={() => aktion(k, "loeschen")}>Konto löschen</button>
          </>
        )}
      >
        {k && (
          <>
            {fehler && <p className="p-fehler" role="alert">{fehler}</p>}
            <Daten zeilen={[
              ["E-Mail", <a key="m" href={`mailto:${k.email}`}>{k.email}</a>],
              ["Firma", k.firma],
              ["Zuletzt angemeldet", k.letzteAnmeldung ? datumZeit(k.letzteAnmeldung) : "noch nie"],
            ]} />
            <h3>Rundgänge im Konto</h3>
            {rundgaenge.length === 0 ? <p className="p-leise">Es gibt noch keine Rundgänge.</p> : (
              <ul className="p-haken">
                {rundgaenge.map((r) => (
                  <li key={r.id}>
                    <label className="p-ankreuz">
                      <input type="checkbox" checked={k.objekte.includes(r.id)} disabled={laeuft} onChange={(e) => schalte(k, r.id, e.target.checked)} />
                      {titel(r.id)} <span className="p-leise">{r.id}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <h3>Projekte</h3>
            {projekte.some((p) => p.kontoId === k.id) ? (
              <ul className="p-verweisliste">
                {projekte.filter((p) => p.kontoId === k.id).map((p) => (
                  <li key={p.id}>
                    <a href={`/de/admin/projekte?id=${p.id}`}>{p.titel || "Ohne Titel"}</a>
                    <Punkt stand={p.stand} text={STAND_TEXT[p.stand]} />
                  </li>
                ))}
              </ul>
            ) : <p className="p-leise">Noch keine Projekte.</p>}
          </>
        )}
      </Seitenblatt>

      <Seitenblatt
        offen={neu === "1"}
        onZu={() => setNeu(null)}
        titel="Konto anlegen"
        unter="Das Startpasswort erscheint danach einmal oben auf der Seite."
      >
        <form
          className="p-formular"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            fuehreAus(async () => {
              const r = await sende<{ konto: KontoOhneHash; passwort: string }>("/api/admin/konten", "POST", { name: f.get("name"), firma: f.get("firma"), email: f.get("email") });
              setKonten((l) => [r.konto, ...l]);
              form.reset();
              setNeu(null);
              zeigeEinmal({ fuer: r.konto.email, passwort: r.passwort });
            });
          }}
        >
          {neu === "1" && fehler && <p className="p-fehler" role="alert">{fehler}</p>}
          <label className="p-feld"><span>Name</span><input name="name" required autoComplete="off" /></label>
          <label className="p-feld"><span>Firma</span><input name="firma" autoComplete="off" /></label>
          <label className="p-feld"><span>E-Mail</span><input name="email" type="email" required autoComplete="off" /></label>
          <div className="p-zeile"><button className="p-knopf klein" disabled={laeuft}>Konto anlegen</button></div>
        </form>
      </Seitenblatt>
    </>
  );
}
